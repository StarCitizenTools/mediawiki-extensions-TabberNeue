<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use MediaWiki\Extension\TabberNeue\DataModel\TabSourceSegment;
use Wikimedia\Parsoid\Core\DOMCompat;
use Wikimedia\Parsoid\DOM\Element;
use Wikimedia\Parsoid\Ext\DOMDataUtils;
use Wikimedia\Parsoid\Ext\DOMUtils;

/**
 * Finds the parts of a tabber in Parsoid's HTML.
 *
 * The attributes start with data-mw, which wikitext cannot set.
 */
class TabberDom {

	/**
	 * On tabbers whose tabs can be edited in the HTML, because they can be traced
	 * back to the page's wikitext. Not on tabbers from templates, for example.
	 */
	public const EDITABLE_ATTRIBUTE = 'data-mw-tabber-editable';

	/**
	 * On the tabber that holds the subtabs of a tab
	 */
	public const SUBTABS_ATTRIBUTE = 'data-mw-tabber-subtabs';

	/**
	 * On panels that editors must leave alone, see EditableTabberBuilder::prepareForEditing()
	 */
	public const LOCKED_ATTRIBUTE = 'data-mw-tabber-locked';

	/**
	 * @return Element[]
	 */
	public static function getPanels( Element $tabber ): array {
		return self::getByClasses( $tabber, [ 'tabber__section', 'tabber__panel' ] );
	}

	/**
	 * @return Element[] The elements that hold the labels
	 */
	public static function getLabels( Element $tabber ): array {
		return self::getByClasses( $tabber, [ 'tabber__header', 'tabber__tabs', 'tabber__tab' ] );
	}

	public static function getSubtabs( Element $panel ): ?Element {
		foreach ( DOMUtils::childNodes( $panel ) as $child ) {
			if ( $child instanceof Element && $child->hasAttribute( self::SUBTABS_ATTRIBUTE ) ) {
				return $child;
			}
		}
		return null;
	}

	/**
	 * Takes the subtabs out of their panel, to handle its own content alone.
	 */
	public static function detachSubtabs( Element $panel ): ?Element {
		$subtabs = self::getSubtabs( $panel );
		if ( $subtabs ) {
			$panel->removeChild( $subtabs );
		}
		return $subtabs;
	}

	/**
	 * @return ?array{int,int} Where the element's wikitext starts and ends on the page
	 */
	public static function getSourceRange( Element $element ): ?array {
		$range = DOMDataUtils::getDataParsoid( $element )->dsr ?? null;
		return $range !== null && $range->start !== null && $range->end !== null ?
			[ $range->start, $range->end ] :
			null;
	}

	/**
	 * Whether every tab in the source is in the HTML. A label that shows nothing,
	 * like a category, has no tab.
	 *
	 * @param ?Element $tabber
	 * @param TabSourceSegment[] $segments
	 */
	public static function hasAllTabs( ?Element $tabber, array $segments ): bool {
		$segments = array_values( array_filter(
			$segments, static fn ( TabSourceSegment $segment ): bool => $segment->label !== null
		) );
		$panels = $tabber ? self::getPanels( $tabber ) : [];
		if ( count( $panels ) !== count( $segments ) ) {
			return false;
		}
		foreach ( $panels as $i => $panel ) {
			if ( !self::hasAllTabs( self::getSubtabs( $panel ), $segments[$i]->subtabs ) ) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Whether there is a <tabber> tag in an element. Not one from a template or
	 * {{#tag:tabber}}, because these have other wikitext.
	 */
	public static function hasTabberTag( Element $element ): bool {
		$templates = [];
		foreach ( DOMUtils::childNodes( $element ) as $child ) {
			if ( !$child instanceof Element ) {
				continue;
			}
			$about = DOMCompat::getAttribute( $child, 'about' );
			if ( $about !== null && DOMUtils::hasTypeOf( $child, 'mw:Transclusion' ) ) {
				$templates[$about] = true;
			}
			if (
				!isset( $templates[$about ?? ''] ) &&
				( DOMUtils::hasTypeOf( $child, 'mw:Extension/tabber' ) || self::hasTabberTag( $child ) )
			) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Child by child, because tabs can hold tabbers with the same classes.
	 *
	 * @param Element $element
	 * @param string[] $classes
	 * @return Element[]
	 */
	private static function getByClasses( Element $element, array $classes ): array {
		$class = array_shift( $classes );
		if ( $class === null ) {
			return [ $element ];
		}
		$found = [];
		foreach ( DOMUtils::childNodes( $element ) as $child ) {
			if ( $child instanceof Element && DOMUtils::hasClass( $child, $class ) ) {
				array_push( $found, ...self::getByClasses( $child, $classes ) );
			}
		}
		return $found;
	}
}
