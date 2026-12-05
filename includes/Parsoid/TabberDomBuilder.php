<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use Closure;
use MediaWiki\Extension\TabberNeue\Config\TabberOptions;
use MediaWiki\Extension\TabberNeue\DataModel\TabId;
use MediaWiki\Extension\TabberNeue\DataModel\TabModel;
use MediaWiki\Extension\TabberNeue\Service\TabberRenderer;
use MediaWiki\Extension\TabberNeue\Service\TabIdRegistry;
use MediaWiki\Extension\TabberNeue\Service\TabParser;
use MediaWiki\Parser\ParserOutputFlags;
use WeakMap;
use Wikimedia\Parsoid\Core\ContentMetadataCollectorStringSets;
use Wikimedia\Parsoid\Core\DOMCompat;
use Wikimedia\Parsoid\DOM\Document;
use Wikimedia\Parsoid\DOM\DocumentFragment;
use Wikimedia\Parsoid\DOM\Element;
use Wikimedia\Parsoid\DOM\Text;
use Wikimedia\Parsoid\Ext\ParsoidExtensionAPI;
use Wikimedia\Parsoid\Fragments\PFragment;

/**
 * Builds a tabber in Parsoid, for <tabber>, <tabbertransclude> and
 * mw.ext.tabber.render. Tab
 * labels and content are parsed by Parsoid as part of the page, so headings,
 * references and links in them work as they do anywhere else on it.
 */
class TabberDomBuilder {

	/**
	 * Elements that show something without any text in them.
	 */
	private const CONTENT_WITHOUT_TEXT = [
		'audio', 'br', 'canvas', 'embed', 'hr', 'iframe', 'img', 'input', 'math', 'object',
		'picture', 'svg', 'video',
	];

	/**
	 * Tab IDs used so far on each page.
	 *
	 * @var WeakMap<Document,array<string,true>>
	 */
	private WeakMap $usedIds;

	public function __construct(
		private readonly TabParser $tabParser,
		private readonly TabIdRegistry $tabIdRegistry,
		private readonly TabberRenderer $renderer,
		private readonly TabberOptions $options
	) {
		$this->usedIds = new WeakMap();
	}

	/**
	 * A label given as a PFragment is always parsed, because it holds markup
	 * that has no plain text form. Content is wikitext, or a DocumentFragment
	 * used as it is. Content given as a Closure that returns either is only
	 * made for tabs that are kept, in order.
	 *
	 * @param ParsoidExtensionAPI $extApi
	 * @param list<array{label:string|PFragment,content:string|PFragment|DocumentFragment|Closure}> $tabs
	 * @param array<string,string> $args The tabber's attributes
	 * @param string $trackingCategory Message key of the tracking category to add
	 */
	public function build(
		ParsoidExtensionAPI $extApi,
		array $tabs,
		array $args,
		string $trackingCategory = TabberRenderer::TABBER_TRACKING_CATEGORY
	): DocumentFragment {
		$tabModels = [];
		$labels = [];
		$contents = [];
		foreach ( $tabs as $tab ) {
			$label = $this->parseLabel( $extApi, $tab['label'] );
			if ( $label === null ) {
				continue;
			}
			$content = $tab['content'] instanceof Closure ? ( $tab['content'] )() : $tab['content'];
			if ( !$content instanceof DocumentFragment ) {
				$content = $this->parseContent( $extApi, $content );
			}
			// After the content, which can hold tabbers that take IDs too. The
			// legacy parser uses the same order, so the IDs match.
			$id = $this->generateUniqueId( $extApi->getTopLevelDoc(), $label );
			// The template gets empty labels and panels. The parsed DOM is put in
			// afterwards, so it never goes through the template as HTML.
			$tabModels[] = new TabModel( $id, '', '' );
			$labels[] = $label;
			$contents[] = $content;
		}

		if ( $tabModels === [] ) {
			return $extApi->htmlToDom( '' );
		}

		$tabber = $extApi->htmlToDom( $this->renderer->renderHtml( $tabModels, $args ) );
		// Search inside the tabber element, whose own class can come from the
		// page and so could match too.
		$wrapper = DOMCompat::getFirstElementChild( $tabber );
		$tabElements = [ ...DOMCompat::querySelectorAll( $wrapper, '.tabber__tab' ) ];
		$panelElements = [ ...DOMCompat::querySelectorAll( $wrapper, '.tabber__panel' ) ];
		foreach ( $labels as $i => $label ) {
			$tabElements[$i]->appendChild( $label );
			$panelElements[$i]->appendChild( $contents[$i] );
		}

		$metadata = $extApi->getMetadata();
		$metadata->appendOutputStrings(
			ContentMetadataCollectorStringSets::MODULE_STYLE,
			TabberRenderer::MODULE_STYLES
		);
		$metadata->appendOutputStrings( ContentMetadataCollectorStringSets::MODULE, TabberRenderer::MODULES );
		$extApi->addTrackingCategory( $trackingCategory );
		// A tab's ID depends on the tabs before it on the page. A selective update
		// re-renders only part of a page, so it would count again from nothing and
		// could repeat an ID. The legacy parser prevents selective updates too.
		$metadata->setOutputFlag( ParserOutputFlags::PREVENT_SELECTIVE_UPDATE->value );

		return $tabber;
	}

	private function generateUniqueId( Document $doc, DocumentFragment $label ): TabId {
		$usedIds = $this->usedIds[$doc] ?? [];
		$id = $this->tabIdRegistry->generateUniqueIdAmong( $label->textContent, $usedIds );
		$this->usedIds[$doc] = $usedIds;
		return $id;
	}

	/**
	 * Returns the label's DOM, or null if the label is empty and the tab is skipped.
	 */
	private function parseLabel( ParsoidExtensionAPI $extApi, string|PFragment $rawLabel ): ?DocumentFragment {
		if ( is_string( $rawLabel ) ) {
			$rawLabel = trim( $rawLabel );
			if ( $rawLabel === '' ) {
				return null;
			}
			if ( !$this->options->parseTabName || !$this->tabParser->hasWikitextMarkup( $rawLabel ) ) {
				$label = $extApi->htmlToDom( '' );
				$label->appendChild( $label->ownerDocument->createTextNode( $rawLabel ) );
				return $label;
			}
		} else {
			$rawLabel = $rawLabel->trim();
		}

		$label = $extApi->wikitextToDOM( $rawLabel, [
			// The label is cut out of its source, so its offsets are not the page's.
			'processInNewFrame' => true,
			'clearDSROffsets' => true,
			'parseOpts' => [ 'extTag' => 'tabber', 'context' => 'inline' ],
		], false );
		return self::hasContent( $label ) ? $label : null;
	}

	private function parseContent( ParsoidExtensionAPI $extApi, string|PFragment $rawContent ): DocumentFragment {
		return $extApi->wikitextToDOM(
			is_string( $rawContent ) ? trim( $rawContent ) : $rawContent->trim(),
			[
				// The content is cut out of its source, so its offsets are not the page's.
				'processInNewFrame' => true,
				'clearDSROffsets' => true,
				'parseOpts' => [ 'extTag' => 'tabber' ],
			],
			true
		);
	}

	/**
	 * Whether a label shows anything. The legacy parser skips a label whose HTML
	 * is empty, so a label that only sets metadata, like a category or
	 * __NOTOC__, has no content here either.
	 */
	private static function hasContent( Element|DocumentFragment $node ): bool {
		foreach ( $node->childNodes as $child ) {
			if ( $child instanceof Text ) {
				if ( trim( $child->nodeValue ?? '' ) !== '' ) {
					return true;
				}
			} elseif ( $child instanceof Element ) {
				$name = strtolower( $child->nodeName );
				if ( $name === 'link' || $name === 'meta' ) {
					continue;
				}
				if ( in_array( $name, self::CONTENT_WITHOUT_TEXT, true ) || self::hasContent( $child ) ) {
					return true;
				}
			}
		}
		return false;
	}
}
