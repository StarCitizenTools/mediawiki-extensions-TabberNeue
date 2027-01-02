<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Unit\Parsing;

use MediaWiki\Extension\TabberNeue\Parsing\TabSourceMap;
use MediaWikiUnitTestCase;

/**
 * @group TabberNeue
 * @group Parsing
 * @covers \MediaWiki\Extension\TabberNeue\Parsing\TabSourceMap
 * @covers \MediaWiki\Extension\TabberNeue\DataModel\TabSourceSegment
 */
class TabSourceMapTest extends MediaWikiUnitTestCase {

	/**
	 * TabSegmentSplitterTest and the VisualEditor dialog's tests use the same examples.
	 *
	 * @dataProvider provideExamples
	 */
	public function testFindsTheSameTabsAsTheSplitter( string $wikitext, array $tabs ): void {
		$this->assertSame( $tabs, $this->flatten( TabSourceMap::outline( $wikitext ), 0 ) );
	}

	public static function provideExamples(): iterable {
		$examples = json_decode( file_get_contents( __DIR__ . '/../../../fixtures/subtabs.json' ), true );
		foreach ( $examples as $example ) {
			// The dialog also lists tabs without a label.
			$tabs = array_filter( $example['tabs'], static fn ( array $tab ): bool => $tab['label'] !== '' );
			yield $example['name'] => [ $example['wikitext'], array_values( $tabs ) ];
		}
	}

	private function flatten( array $outline, int $level ): array {
		$tabs = [];
		foreach ( $outline as [ $label, $content, $subtabs ] ) {
			$tabs[] = [ 'label' => $label, 'content' => $content, 'level' => $level ];
			array_push( $tabs, ...$this->flatten( $subtabs, $level + 1 ) );
		}
		return $tabs;
	}

	public function testRangesAreBytesAndCoverEverything(): void {
		$source = "\n|-| Ä = \n é\n|--|S=s\n|--|T=\n|-|no label|-|\n";

		$segments = TabSourceMap::split( $source );

		$this->assertSame( $source, implode( '|-|', array_map(
			static fn ( $segment ) => substr( $source, $segment->start, $segment->end - $segment->start ),
			$segments
		) ) );
		$this->assertSame( [ null, 'Ä', null, null ], array_column( $segments, 'label' ) );
		$tab = $segments[1];
		$this->assertSame( 'é', substr( $source, $tab->contentStart, $tab->contentEnd - $tab->contentStart ) );
		$this->assertSame( "|--|S=s\n|--|T=\n", substr( $source, $tab->bodyEnd, $tab->end - $tab->bodyEnd ) );
		$this->assertSame( [ null, 'S', 'T' ], array_column( $tab->subtabs, 'label' ) );
	}

	public function testEmptyContentIsAnEmptyRange(): void {
		$tab = TabSourceMap::split( "A= \n " )[0];

		$this->assertSame( 2, $tab->contentStart );
		$this->assertSame( 2, $tab->contentEnd );
	}
}
