<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsing;

use MediaWiki\Extension\TabberNeue\DataModel\TabSourceSegment;

/**
 * Finds the tabs and subtabs of a <tabber>, and where they are in the source.
 * This way an edited tab can be put back in the place it came from.
 *
 * Subtab markers only count at the start of a line, because `||--||` is a table
 * cell with a dash. Those with more than MAX_DASHES dashes, or that skip a level,
 * are text.
 *
 * The VisualEditor dialog finds tabs by the same rules, in
 * ve.ui.MWTabberDialog.js and ve.ui.MWTabberTree.js.
 *
 * No MediaWiki dependencies — fully unit-testable.
 */
class TabSourceMap {

	/**
	 * A pipe after the marker, with or without dashes before it, means a table
	 * row: `|--||` in wikitext, or `|--|--|` and `|--|:-:|` in Markdown.
	 */
	public const NOT_TABLE_ROW = '(?!:?-*:?\|)';

	/**
	 * Most dashes a marker can have, which limits how deep tabbers can nest.
	 * Each level holds a copy of the text below it, so hundreds of levels would
	 * use up the memory.
	 */
	public const MAX_DASHES = 10;

	private const VOID_ELEMENTS = [ 'br', 'hr', 'img', 'link', 'meta', 'wbr' ];

	/**
	 * @return TabSourceSegment[] In order, and with the segments that make no tab
	 */
	public static function split( string $source ): array {
		return self::splitRange( $source, 0, strlen( $source ), 0 );
	}

	/**
	 * The marker before each tab of a level, 0 for the main tabs.
	 */
	public static function marker( int $level ): string {
		return '|' . str_repeat( '-', $level + 1 ) . '|';
	}

	/**
	 * What a source means: its tabs as nested lists of label, content and subtabs.
	 *
	 * @param string $source
	 * @param ?TabSourceSegment[] $segments
	 * @return list<array{string,string,array}>
	 */
	public static function outline( string $source, ?array $segments = null ): array {
		$tabs = [];
		foreach ( $segments ?? self::split( $source ) as $segment ) {
			if ( $segment->label !== null ) {
				$tabs[] = [
					$segment->label,
					$segment->getContent( $source ),
					self::outline( $source, $segment->subtabs ),
				];
			}
		}
		return $tabs;
	}

	/**
	 * Whether markup in the text of a tab is still open where its subtabs start,
	 * like a comment or a <div>. The subtabs are then hidden or inside of it, so
	 * the two cannot be parsed one by one. This can be true by mistake.
	 *
	 * @param string $source
	 * @param TabSourceSegment[] $segments
	 */
	public static function hasMarkupAroundSubtabs( string $source, array $segments ): bool {
		foreach ( $segments as $segment ) {
			if ( $segment->subtabs !== [] && (
				self::hasOpenMarkup( $segment->getBody( $source ) ) ||
				self::hasMarkupAroundSubtabs( $source, $segment->subtabs )
			) ) {
				return true;
			}
		}
		return false;
	}

	private static function hasOpenMarkup( string $text ): bool {
		$text = preg_replace( [ '/<!--.*?-->/s', '#<nowiki\s*>.*?</nowiki\s*>#si' ], '', $text );
		if (
			// Null if a comment is too long for PCRE
			$text === null || str_contains( $text, '<!--' ) ||
			substr_count( $text, '{{' ) !== substr_count( $text, '}}' ) ||
			substr_count( $text, '[[' ) !== substr_count( $text, ']]' ) ||
			preg_match_all( '/^[\s:]*\{\|/m', $text ) !== preg_match_all( '/^\s*\|\}/m', $text )
		) {
			return true;
		}
		$open = [];
		preg_match_all( '#<(/?)([a-z][a-z0-9]*)\b[^<>]*?(/?)>#i', $text, $tags, PREG_SET_ORDER );
		foreach ( $tags as [ , $isEnd, $name, $isSelfClosed ] ) {
			$name = strtolower( $name );
			if ( $isSelfClosed === '' && !in_array( $name, self::VOID_ELEMENTS, true ) ) {
				$open[$name] = ( $open[$name] ?? 0 ) + ( $isEnd === '' ? 1 : -1 );
			}
		}
		return array_filter( $open ) !== [];
	}

	/**
	 * @return TabSourceSegment[]
	 */
	private static function splitRange( string $source, int $from, int $to, int $level ): array {
		$segments = [];
		$start = $from;
		foreach ( self::findMarkers( $source, $from, $to, $level ) as $position ) {
			$segments[] = self::makeSegment( $source, $start, $position, $level );
			$start = $position + strlen( self::marker( $level ) );
		}
		$segments[] = self::makeSegment( $source, $start, $to, $level );
		return $segments;
	}

	/**
	 * @return int[]
	 */
	private static function findMarkers( string $source, int $from, int $to, int $level ): array {
		$marker = preg_quote( self::marker( $level ), '/' );
		preg_match_all(
			$level === 0 ? "/$marker/" : "/^$marker" . self::NOT_TABLE_ROW . '/m',
			substr( $source, $from, $to - $from ),
			$matches,
			PREG_OFFSET_CAPTURE
		);
		return array_map( static fn ( array $match ): int => $match[1] + $from, $matches[0] );
	}

	private static function makeSegment( string $source, int $start, int $end, int $level ): TabSourceSegment {
		$equals = strpos( substr( $source, $start, $end - $start ), '=' );
		if ( $equals === false ) {
			return new TabSourceSegment( $start, $end );
		}
		$bodyStart = $start + $equals + 1;
		$bodyEnd = $end;
		$subtabs = [];
		if ( $level + 2 <= self::MAX_DASHES ) {
			$firstSubtab = self::findMarkers( $source, $bodyStart, $end, $level + 1 )[0] ?? null;
			if ( $firstSubtab !== null ) {
				$bodyEnd = $firstSubtab;
				$subtabs = self::splitRange( $source, $firstSubtab, $end, $level + 1 );
			}
		}
		[ $labelStart, $labelEnd ] = self::trimRange( $source, $start, $bodyStart - 1 );
		[ $contentStart, $contentEnd ] = self::trimRange( $source, $bodyStart, $bodyEnd );
		return new TabSourceSegment(
			$start,
			$end,
			$labelEnd > $labelStart ? substr( $source, $labelStart, $labelEnd - $labelStart ) : null,
			$labelStart,
			$labelEnd,
			$bodyStart,
			$bodyEnd,
			$contentStart,
			$contentEnd,
			$subtabs
		);
	}

	/**
	 * @return int[] The range without the whitespace around it, or an empty range
	 *  at its start
	 */
	private static function trimRange( string $source, int $from, int $to ): array {
		$text = substr( $source, $from, $to - $from );
		$trimmed = trim( $text );
		if ( $trimmed === '' ) {
			return [ $from, $from ];
		}
		$start = $from + strlen( $text ) - strlen( ltrim( $text ) );
		return [ $start, $start + strlen( $trimmed ) ];
	}
}
