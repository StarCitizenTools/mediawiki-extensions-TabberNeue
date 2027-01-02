<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use Closure;
use MediaWiki\Extension\TabberNeue\Config\TabberOptions;
use MediaWiki\Extension\TabberNeue\DataModel\TabId;
use MediaWiki\Extension\TabberNeue\DataModel\TabModel;
use MediaWiki\Extension\TabberNeue\DataModel\TabSourceSegment;
use MediaWiki\Extension\TabberNeue\Parsing\TabSourceMap;
use MediaWiki\Extension\TabberNeue\Service\TabberRenderer;
use MediaWiki\Extension\TabberNeue\Service\TabIdRegistry;
use MediaWiki\Extension\TabberNeue\Service\TabParser;
use MediaWiki\Parser\ParserOutputFlags;
use WeakMap;
use Wikimedia\Parsoid\Core\ContentMetadataCollectorStringSets;
use Wikimedia\Parsoid\Core\DOMCompat;
use Wikimedia\Parsoid\Core\DomSourceRange;
use Wikimedia\Parsoid\Core\SourceRange;
use Wikimedia\Parsoid\DOM\Comment;
use Wikimedia\Parsoid\DOM\Document;
use Wikimedia\Parsoid\DOM\DocumentFragment;
use Wikimedia\Parsoid\DOM\Element;
use Wikimedia\Parsoid\DOM\Node;
use Wikimedia\Parsoid\DOM\Text;
use Wikimedia\Parsoid\Ext\DOMDataUtils;
use Wikimedia\Parsoid\Ext\DOMUtils;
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
	 * made for tabs that are kept, in order. With $idsBeforeContent, the Closure
	 * is told whether its tab is the one that is open at first.
	 *
	 * @param ParsoidExtensionAPI $extApi
	 * @param list<array{label:string|PFragment,content:string|PFragment|DocumentFragment|Closure}> $tabs
	 * @param array<string,string> $args The tabber's attributes
	 * @param string $trackingCategory Message key of the tracking category to add
	 * @param bool $idsBeforeContent Give every tab its ID before making any
	 *  content, as the legacy parser does for <tabbertransclude>. Otherwise a
	 *  tab gets its ID after its content, as the legacy parser does for
	 *  <tabber>. Content can hold tabbers, which take IDs too, so the order
	 *  decides which tab gets an ID and which gets a suffix.
	 */
	public function build(
		ParsoidExtensionAPI $extApi,
		array $tabs,
		array $args,
		string $trackingCategory = TabberRenderer::TABBER_TRACKING_CATEGORY,
		bool $idsBeforeContent = false
	): DocumentFragment {
		$doc = $extApi->getTopLevelDoc();
		$tabModels = [];
		$labels = [];
		$contents = [];
		foreach ( $tabs as $tab ) {
			$label = $this->parseLabel( $extApi, $tab['label'] );
			if ( $label === null ) {
				continue;
			}
			if ( $idsBeforeContent ) {
				$id = $this->generateUniqueId( $doc, $label );
				$content = $tab['content'];
			} else {
				$content = $this->makeContent( $extApi, $tab['content'] );
				$id = $this->generateUniqueId( $doc, $label );
			}
			// The template gets empty labels and panels. The parsed DOM is put in
			// afterwards, so it never goes through the template as HTML.
			$tabModels[] = new TabModel( $id, '', '' );
			$labels[] = $label;
			$contents[] = $content;
		}
		if ( $idsBeforeContent ) {
			$defaultTab = TabberRenderer::resolveDefaultTab( $args, count( $contents ) );
			foreach ( $contents as $i => $content ) {
				$contents[$i] = $this->makeContent( $extApi, $content, $i === $defaultTab );
			}
		}

		if ( $tabModels === [] ) {
			return $extApi->htmlToDom( '' );
		}

		$tabber = $extApi->htmlToDom( $this->renderer->renderHtml( $tabModels, $args ) );
		// Search inside the tabber element, whose own class can come from the
		// page and so could match too.
		$wrapper = DOMCompat::getFirstElementChild( $tabber );
		$tabElements = TabberDom::getLabels( $wrapper );
		$panelElements = TabberDom::getPanels( $wrapper );
		foreach ( $labels as $i => $label ) {
			$tabElements[$i]->appendChild( $label );
			// PHP warns about an empty fragment.
			if ( $contents[$i]->hasChildNodes() ) {
				$panelElements[$i]->appendChild( $contents[$i] );
			}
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

	/**
	 * Builds a tabber whose tabs can be edited in the HTML. Its content knows its
	 * place in the page's wikitext, so that Parsoid can copy what was not edited.
	 *
	 * @param ParsoidExtensionAPI $extApi
	 * @param string $source What is between the tags
	 * @param int $offset Where that starts on the page
	 * @param array<string,string> $args The tabber's attributes
	 */
	public function buildEditable(
		ParsoidExtensionAPI $extApi, string $source, int $offset, array $args
	): DocumentFragment {
		$segments = TabSourceMap::split( $source );
		$fragment = $this->buildFromSegments( $extApi, $source, $segments, $offset, $args );
		$tabber = DOMCompat::getFirstElementChild( $fragment );
		// A tab that is not shown would be lost when the tabber is written back.
		if ( $tabber && TabberDom::hasAllTabs( $tabber, $segments ) ) {
			$tabber->setAttribute( TabberDom::EDITABLE_ATTRIBUTE, '' );
		}
		return $fragment;
	}

	/**
	 * @param ParsoidExtensionAPI $extApi
	 * @param string $source
	 * @param TabSourceSegment[] $segments
	 * @param int $offset
	 * @param array<string,string> $args
	 */
	private function buildFromSegments(
		ParsoidExtensionAPI $extApi, string $source, array $segments, int $offset, array $args
	): DocumentFragment {
		$tabs = [];
		// The content is only made for tabs that are shown.
		$shown = [];
		$locked = [];
		foreach ( $segments as $segment ) {
			if ( $segment->label === null ) {
				continue;
			}
			$tabs[] = [
				'label' => $segment->label,
				'content' => function () use ( $extApi, $source, $segment, $offset, &$shown, &$locked ) {
					$wikitext = $segment->getContent( $source );
					$content = $extApi->wikitextToDOM(
						$wikitext,
						[
							'srcOffsets' => new SourceRange(
								$segment->contentStart + $offset, $segment->contentEnd + $offset
							),
							'parseOpts' => [ 'extTag' => 'tabber' ],
						],
						true
					);
					$shown[] = $segment;
					$locked[] = !self::prepareForEditing( $content ) ||
						self::hasTextWithoutNode( $content, $wikitext, $segment->contentStart + $offset );
					if ( $segment->subtabs !== [] ) {
						$subtabs = $this->buildFromSegments( $extApi, $source, $segment->subtabs, $offset, [] );
						DOMCompat::getFirstElementChild( $subtabs )
							?->setAttribute( TabberDom::SUBTABS_ATTRIBUTE, '' );
						// Empty if none of them has a label
						if ( $subtabs->hasChildNodes() ) {
							$content->appendChild( $subtabs );
						}
					}
					return $content;
				},
			];
		}

		$fragment = $this->build( $extApi, $tabs, $args );
		$tabber = DOMCompat::getFirstElementChild( $fragment );
		foreach ( $tabber ? TabberDom::getPanels( $tabber ) : [] as $i => $panel ) {
			DOMDataUtils::getDataParsoid( $panel )->dsr = new DomSourceRange(
				$shown[$i]->contentStart + $offset, $shown[$i]->contentEnd + $offset, 0, 0
			);
			if ( $locked[$i] ) {
				$panel->setAttribute( TabberDom::LOCKED_ATTRIBUTE, '' );
			}
		}
		return $fragment;
	}

	/**
	 * HTML moves text that is in a table but not in a cell to before the table.
	 *
	 * If a template made that text, its source range is the whole table. Parsoid's
	 * cleanup would empty the range, because it does not look for templates inside
	 * extension tags, and the table would be lost when the tab is edited.
	 *
	 * @param Node $parent
	 * @param array<string,true> &$templates Used when this calls itself
	 * @return bool Whether the content can be edited. If such text is not from a
	 *  template, Parsoid would write it twice: before the table, and as a part of
	 *  the table. It does so outside of tabbers too.
	 */
	private static function prepareForEditing( Node $parent, array &$templates = [] ): bool {
		$isEditable = true;
		// Selecting all elements of a fragment is slow for large tabs.
		foreach ( DOMUtils::childNodes( $parent ) as $element ) {
			if ( !$element instanceof Element ) {
				continue;
			}
			$about = DOMCompat::getAttribute( $element, 'about' ) ?? '';
			$isTemplate = DOMUtils::hasTypeOf( $element, 'mw:Transclusion' );
			if ( $isTemplate ) {
				$templates[$about] = true;
			}
			$dataParsoid = DOMDataUtils::getDataParsoid( $element );
			if ( !empty( $dataParsoid->fostered ) ) {
				if ( $isTemplate ) {
					unset( $dataParsoid->fostered );
				} elseif ( !isset( $templates[$about] ) ) {
					$isEditable = false;
				}
			}
			$isEditable = self::prepareForEditing( $element, $templates ) && $isEditable;
		}
		return $isEditable;
	}

	/**
	 * Whether none of the nodes came from some part of a tab's source, like a stray
	 * </li>. Parsoid writes an edited tab node by node, so it would leave that out.
	 */
	private static function hasTextWithoutNode( DocumentFragment $content, string $source, int $start ): bool {
		$ranges = [];
		$hasComment = false;
		foreach ( DOMUtils::childNodes( $content ) as $node ) {
			$hasComment = $hasComment || $node instanceof Comment;
			// Parsoid removes the placeholder of a stray tag later on
			if ( $node instanceof Element && !DOMUtils::hasTypeOf( $node, 'mw:Placeholder/StrippedTag' ) ) {
				$ranges[] = TabberDom::getSourceRange( $node ) ?? [ $start, $start ];
			}
		}
		// HTML can move nodes, see above
		sort( $ranges );
		$rest = '';
		$position = 0;
		foreach ( $ranges as [ $from, $to ] ) {
			if ( $from - $start > $position ) {
				$rest .= substr( $source, $position, $from - $start - $position );
			}
			$position = max( $position, $to - $start );
		}
		$rest .= substr( $source, $position );
		if ( $hasComment ) {
			// Null if a comment is too long for PCRE
			$rest = preg_replace( '/<!--.*?-->/s', '', $rest ) ?? $rest;
		}
		return trim( $rest ) !== '';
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

	private function makeContent(
		ParsoidExtensionAPI $extApi,
		string|PFragment|DocumentFragment|Closure $content,
		bool $isDefault = false
	): DocumentFragment {
		if ( $content instanceof Closure ) {
			$content = $content( $isDefault );
		}
		return $content instanceof DocumentFragment ? $content : $this->parseContent( $extApi, $content );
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
