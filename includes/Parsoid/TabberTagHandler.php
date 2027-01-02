<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use MediaWiki\Extension\TabberNeue\Parsing\TabSegmentSplitter;
use MediaWiki\Extension\TabberNeue\Parsing\TabSourceMap;
use MediaWiki\Parser\Sanitizer;
use Wikimedia\Parsoid\DOM\DocumentFragment;
use Wikimedia\Parsoid\DOM\Element;
use Wikimedia\Parsoid\Ext\DOMDataUtils;
use Wikimedia\Parsoid\Ext\ExtensionTagHandler;
use Wikimedia\Parsoid\Ext\ParsoidExtensionAPI;
use Wikimedia\Parsoid\NodeData\DataMwBody;

/**
 * Renders <tabber> in Parsoid, and writes tabs that were edited in the HTML back
 * as wikitext. The legacy parser keeps using TabberHandler.
 */
class TabberTagHandler extends ExtensionTagHandler {

	public function __construct(
		private readonly TabSegmentSplitter $splitter,
		private readonly TabberDomBuilder $builder
	) {
	}

	/** @inheritDoc */
	public function sourceToDom( ParsoidExtensionAPI $extApi, string $src, array $extArgs ): DocumentFragment {
		$args = $extApi->extArgsToArray( $extArgs );
		$offset = $this->getPageOffset( $extApi, $src );
		if ( $offset !== null ) {
			return $this->builder->buildEditable( $extApi, $src, $offset, $args );
		}

		$tabs = [];
		foreach ( $this->splitter->splitTabber( $src ) as $segment ) {
			$tabs[] = [ 'label' => $segment->rawLabel, 'content' => $segment->rawContent ];
		}
		return $this->builder->build( $extApi, $tabs, $args );
	}

	/**
	 * Where the text between the tags starts on the page. Null if it is not there
	 * as it is, like for a tabber from a template or {{#tag:tabber}}.
	 */
	private function getPageOffset( ParsoidExtensionAPI $extApi, string $src ): ?int {
		$range = $extApi->extTag->getOffsets();
		if (
			$extApi->inTemplate() || $extApi->extTag->isSelfClosed() ||
			$range === null || !$range->hasValidTagWidths()
		) {
			return null;
		}
		$page = $extApi->getPageConfig()->getPageMainContent();
		if ( substr( $page, $range->innerStart(), $range->innerLength() ) !== $src ) {
			return null;
		}
		if ( TabSourceMap::hasMarkupAroundSubtabs( $src ) ) {
			return null;
		}
		// They only differ for markers in odd places, like in the label of a subtab.
		return TabSourceMap::outline( $src ) === $this->getOutline( $src ) ? $range->innerStart() : null;
	}

	/**
	 * The same as TabSourceMap::outline(), but from the splitter that the legacy
	 * parser uses.
	 */
	private function getOutline( string $src ): array {
		$tabs = [];
		foreach ( $this->splitter->splitTabber( $src ) as $segment ) {
			$label = trim( $segment->rawLabel );
			if ( $label === '' ) {
				continue;
			}
			$content = $segment->rawContent;
			$subtabs = [];
			$subtabsStart = str_ends_with( $content, "\n</tabber>" ) ? strpos( $content, "<tabber>\n" ) : false;
			if ( $subtabsStart !== false ) {
				$subtabs = $this->getOutline(
					substr( $content, $subtabsStart + strlen( "<tabber>\n" ), -strlen( "\n</tabber>" ) )
				);
				$content = substr( $content, 0, $subtabsStart );
			}
			$tabs[] = [ $label, trim( $content ), $subtabs ];
		}
		return $tabs;
	}

	/** @inheritDoc */
	public function diffHandler(
		ParsoidExtensionAPI $extApi, callable $domDiff, Element $origNode, Element $editedNode
	): bool {
		return $origNode->hasAttribute( TabberDom::EDITABLE_ATTRIBUTE ) &&
			$editedNode->hasAttribute( TabberDom::EDITABLE_ATTRIBUTE ) &&
			( new TabberDiffer( $domDiff ) )->diff( $origNode, $editedNode );
	}

	/**
	 * The `extsrc` in data-mw is what the HTML was made from. If it was changed, or
	 * if the page's wikitext is not known, it is the only thing to go by, as it
	 * is for other extension tags. Clients that remove it always get the tabs as
	 * they are in the HTML.
	 *
	 * @inheritDoc
	 */
	public function domToWikitext( ParsoidExtensionAPI $extApi, Element $node, bool $wrapperUnmodified ) {
		if ( !$node->hasAttribute( TabberDom::EDITABLE_ATTRIBUTE ) ) {
			return false;
		}
		[ $startTag, $source, $offset ] = $this->getPageSource( $extApi, $node ) ?? [ null, null, 0 ];
		$dataMw = DOMDataUtils::getDataMw( $node );
		$extsrc = $dataMw->body->extsrc ?? null;
		if ( $extsrc !== null && $extsrc !== $source ) {
			return false;
		}
		if ( $startTag === null || !( $wrapperUnmodified || self::hasSameAttributes( $node, $startTag ) ) ) {
			// Without a body, the tag would be self-closed.
			$dataMw->body ??= new DataMwBody;
			$startTag = $extApi->extStartTagToWikitext( $node );
		}
		$serializer = new TabberSourceSerializer( $extApi, $this->builder->areLabelsWikitext() );
		return $startTag . $serializer->serialize( $node, $source, $offset ) . '</tabber>';
	}

	/**
	 * @return ?array{string,string,int} The start tag, what follows it, and where
	 *  that starts on the page
	 */
	private function getPageSource( ParsoidExtensionAPI $extApi, Element $node ): ?array {
		[ $start, $end ] = TabberDom::getSourceRange( $node ) ?? [ 0, 0 ];
		$source = substr( $extApi->getPageConfig()->getPageMainContent(), $start, $end - $start );
		$range = DOMDataUtils::getDataParsoid( $node )->dsr ?? null;
		$openWidth = $range->openWidth ?? 0;
		$bodyLength = strlen( $source ) - $openWidth - ( $range->closeWidth ?? 0 );
		if ( $openWidth === 0 || $bodyLength < 0 ) {
			return null;
		}
		$startTag = substr( $source, 0, $openWidth );
		$endTag = substr( $source, $openWidth + $bodyLength );
		if ( !preg_match( '/^<tabber[\s>]/i', $startTag ) || !preg_match( '/^<\/tabber\s*>$/iD', $endTag ) ) {
			return null;
		}
		return [ $startTag, substr( $source, $openWidth, $bodyLength ), $start + $openWidth ];
	}

	private static function hasSameAttributes( Element $node, string $startTag ): bool {
		$attributes = DOMDataUtils::getDataMw( $node )->getExtAttribs() ?? [];
		return Sanitizer::decodeTagAttributes( substr( $startTag, strlen( '<tabber' ), -1 ) ) === $attributes;
	}
}
