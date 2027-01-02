<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use MediaWiki\Extension\TabberNeue\DataModel\TabSourceSegment;
use Wikimedia\Parsoid\Core\DOMCompat;
use Wikimedia\Parsoid\Core\DomSourceRange;
use Wikimedia\Parsoid\Core\SourceRange;
use Wikimedia\Parsoid\DOM\Comment;
use Wikimedia\Parsoid\DOM\DocumentFragment;
use Wikimedia\Parsoid\DOM\Element;
use Wikimedia\Parsoid\DOM\Node;
use Wikimedia\Parsoid\Ext\DOMDataUtils;
use Wikimedia\Parsoid\Ext\DOMUtils;
use Wikimedia\Parsoid\Ext\ParsoidExtensionAPI;

/**
 * Builds a tabber whose tabs can be edited in the HTML. Its content knows its
 * place in the page's wikitext, so that Parsoid can copy what was not edited.
 *
 * TabberSourceSerializer writes it back as wikitext.
 */
class EditableTabberBuilder {

	public function __construct(
		private readonly TabberDomBuilder $builder
	) {
	}

	/**
	 * @param ParsoidExtensionAPI $extApi
	 * @param string $source What is between the tags
	 * @param TabSourceSegment[] $segments Its tabs, see TabSourceMap::split()
	 * @param int $offset Where that starts on the page
	 * @param array<string,string> $args The tabber's attributes
	 */
	public function build(
		ParsoidExtensionAPI $extApi, string $source, array $segments, int $offset, array $args
	): DocumentFragment {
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

		$fragment = $this->builder->build( $extApi, $tabs, $args );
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
}
