<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsing;

use MediaWiki\Extension\TabberNeue\DataModel\TabSegment;
use MediaWiki\Extension\TabberNeue\DataModel\TabSourceSegment;
use MediaWiki\Extension\TabberNeue\DataModel\TransclusionLine;

/**
 * Pure splitting of <tabber> and <tabbertransclude> input syntax.
 * No MediaWiki dependencies — fully unit-testable.
 */
class TabSegmentSplitter {

	/**
	 * Splits <tabber> input into segments. Format:
	 *   |-|Label1=Content1|-|Label2=Content2...
	 *
	 * Empty segments are skipped. Segments without an `=` are skipped.
	 *
	 * Lines in a tab that start with `|--|` start tabs of a tabber inside that
	 * tab, `|---|` one level further down, and so on.
	 *
	 * @return TabSegment[]
	 */
	public function splitTabber( string $wikitext ): array {
		$segments = [];
		foreach ( TabSourceMap::split( $wikitext ) as $segment ) {
			if ( !$segment->hasBody() ) {
				continue;
			}
			$content = $segment->getBody( $wikitext );
			if ( $segment->subtabs !== [] ) {
				// The parser renders this tag like any other, and the level below it
				// goes through here again.
				$content .= "<tabber>\n" . self::moveUp( $wikitext, $segment->subtabs, 0 ) . "\n</tabber>";
			}
			$segments[] = new TabSegment(
				substr( $wikitext, $segment->start, $segment->bodyStart - strlen( '=' ) - $segment->start ),
				$content
			);
		}
		return $segments;
	}

	/**
	 * Writes subtabs with a dash less in their markers, and in those below them.
	 *
	 * @param string $wikitext
	 * @param TabSourceSegment[] $segments
	 * @param int $level The level they get
	 */
	private static function moveUp( string $wikitext, array $segments, int $level ): string {
		$parts = [];
		foreach ( $segments as $segment ) {
			if ( !$segment->hasBody() ) {
				$parts[] = substr( $wikitext, $segment->start, $segment->end - $segment->start );
				continue;
			}
			$body = $segment->getBody( $wikitext );
			$parts[] = substr( $wikitext, $segment->start, $segment->bodyStart - $segment->start ) .
				// Right after a label, `|--|` can be text. With a level less, it would
				// start a subtab there, and the space prevents that.
				( str_starts_with( $body, '|-' ) ? ' ' : '' ) .
				$body .
				self::moveUp( $wikitext, $segment->subtabs, $level + 1 );
		}
		return implode( TabSourceMap::marker( $level ), $parts );
	}

	/**
	 * Splits <tabbertransclude> input into lines. Format (one per line):
	 *   PageName|Label
	 *
	 * Empty lines are skipped. Missing labels become empty strings.
	 *
	 * @return TransclusionLine[]
	 */
	public function splitTransclude( string $wikitext ): array {
		$lines = [];
		foreach ( explode( "\n", $wikitext ) as $line ) {
			if ( trim( $line ) === '' ) {
				continue;
			}
			[ $pageName, $rawLabel ] = array_pad( explode( '|', $line, 2 ), 2, '' );
			$lines[] = new TransclusionLine( $pageName, $rawLabel );
		}
		return $lines;
	}
}
