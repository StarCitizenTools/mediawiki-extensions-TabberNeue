<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsing;

use MediaWiki\Extension\TabberNeue\DataModel\TabSegment;
use MediaWiki\Extension\TabberNeue\DataModel\TransclusionLine;

/**
 * Pure splitting of <tabber> and <tabbertransclude> input syntax.
 * No MediaWiki dependencies — fully unit-testable.
 */
class TabSegmentSplitter {

	/**
	 * Skips comments and tags whose text is not wikitext in a pattern, so that
	 * what follows only matches outside of them. Uses capture group 1.
	 */
	private const SKIP_LITERAL_TEXT =
		'(?:<!--.*?-->|<(nowiki|pre|syntaxhighlight|source)\b[^>]*(?<!/)>.*?</\1\s*>)(*SKIP)(*FAIL)|';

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
	 * Only at the start of a line, because `||--||` is a table cell with a dash,
	 * and not in text that is shown as it is, such as in <nowiki>.
	 */
	private function nestSubtabs( string $content ): string {
		$parts = preg_split( '~' . self::SKIP_LITERAL_TEXT . '^(?=\|--\|)~ism', $content, 2 );
		if ( $parts === false || count( $parts ) < 2 ) {
			return $content;
		}
		$subtabs = preg_replace( '~' . self::SKIP_LITERAL_TEXT . '^\|-(-+)\|~ism', '|$2|', $parts[1] );
		if ( $subtabs === null ) {
			return $content;
		}
		return $parts[0] . "<tabber>\n" . $subtabs . "\n</tabber>";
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
