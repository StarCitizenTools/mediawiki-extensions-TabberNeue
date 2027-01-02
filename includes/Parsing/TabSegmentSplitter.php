<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsing;

use MediaWiki\Extension\TabberNeue\DataModel\TabSegment;
use MediaWiki\Extension\TabberNeue\DataModel\TransclusionLine;

/**
 * Pure splitting of <tabber> and <tabbertransclude> input syntax.
 * No MediaWiki dependencies — fully unit-testable.
 *
 * The VisualEditor dialog finds subtabs by the same rules, in
 * ve.ui.MWTabberDialog.js and ve.ui.MWTabberTree.js. So does TabSourceMap.
 */
class TabSegmentSplitter {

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

	/** What subtabs are put between, as content of the tab they are in */
	public const SUBTABS_START = "<tabber>\n";
	public const SUBTABS_END = "\n</tabber>";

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
		foreach ( explode( '|-|', $wikitext ) as $segment ) {
			if ( trim( $segment ) === '' ) {
				continue;
			}
			$parts = explode( '=', $segment, 2 );
			if ( count( $parts ) < 2 ) {
				continue;
			}
			$segments[] = new TabSegment( $parts[0], $this->nestSubtabs( $parts[1] ) );
		}
		return $segments;
	}

	/**
	 * Wraps everything from the first `|--|` on in a <tabber> tag, one level up.
	 * The parser then renders that tag like any other, and the level below it
	 * goes through here again.
	 *
	 * Only at the start of a line, because `||--||` is a table cell with a dash.
	 * Markers with more than MAX_DASHES dashes stay as text.
	 */
	private function nestSubtabs( string $content ): string {
		$parts = preg_split( '/^(?=\|--\|' . self::NOT_TABLE_ROW . ')/m', $content, 2 );
		if ( $parts === false || count( $parts ) < 2 ) {
			return $content;
		}
		$subtabs = preg_replace(
			'/^\|-(-{1,' . ( self::MAX_DASHES - 1 ) . '})\|' . self::NOT_TABLE_ROW . '/m',
			'|$1|',
			$parts[1]
		);
		return $parts[0] . self::SUBTABS_START . $subtabs . self::SUBTABS_END;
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
