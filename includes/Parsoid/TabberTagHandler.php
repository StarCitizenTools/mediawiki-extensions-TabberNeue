<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use MediaWiki\Extension\TabberNeue\Config\TabberOptions;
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
		private readonly TabberDomBuilder $builder,
		private readonly TabberOptions $options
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
		$segments = TabSourceMap::split( $src );
		if ( TabSourceMap::hasMarkupAroundSubtabs( $src, $segments ) ) {
			return null;
		}
		// They only differ for markers in odd places, like in the label of a subtab.
		return TabSourceMap::outline( $src, $segments ) === $this->getOutline( $src ) ? $range->innerStart() : null;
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
			$subtabsStart = str_ends_with( $content, TabSegmentSplitter::SUBTABS_END ) ?
				strpos( $content, TabSegmentSplitter::SUBTABS_START ) :
				false;
			if ( $subtabsStart !== false ) {
				$subtabs = $this->getOutline( substr(
					$content,
					$subtabsStart + strlen( TabSegmentSplitter::SUBTABS_START ),
					-strlen( TabSegmentSplitter::SUBTABS_END )
				) );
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
		$serializer = new TabberSourceSerializer( $extApi, $this->options->parseTabName, $source, $offset );
		return $startTag . $serializer->serialize( $node ) . '</tabber>';
	}

	/**
	 * Parsoid's getOrigSrc() has no source for a tabber that it did not compare,
	 * see TabberDiffer::getResult().
	 *
	 * @return ?array{string,string,int} The start tag, what follows it, and where
	 *  that starts on the page
	 */
	private function getPageSource( ParsoidExtensionAPI $extApi, Element $node ): ?array {
		$range = DOMDataUtils::getDataParsoid( $node )->dsr ?? null;
		[ $start, $end ] = TabberDom::getSourceRange( $node ) ?? [ null, null ];
		if ( $start === null || !$range->hasValidTagWidths() || $range->innerLength() < 0 ) {
			return null;
		}
		$page = $extApi->getPageConfig()->getPageMainContent();
		$startTag = substr( $page, $start, $range->innerStart() - $start );
		$endTag = substr( $page, $range->innerEnd(), $end - $range->innerEnd() );
		if ( !preg_match( '/^<tabber[\s>]/i', $startTag ) || !preg_match( '/^<\/tabber\s*>$/iD', $endTag ) ) {
			return null;
		}
		return [ $startTag, substr( $page, $range->innerStart(), $range->innerLength() ), $range->innerStart() ];
	}

	private static function hasSameAttributes( Element $node, string $startTag ): bool {
		$attributes = DOMDataUtils::getDataMw( $node )->getExtAttribs() ?? [];
		return Sanitizer::decodeTagAttributes( substr( $startTag, strlen( '<tabber' ), -1 ) ) === $attributes;
	}
}
