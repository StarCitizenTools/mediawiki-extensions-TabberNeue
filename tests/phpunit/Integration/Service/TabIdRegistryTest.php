<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Integration\Service;

use MediaWiki\Extension\TabberNeue\Config\TabberOptions;
use MediaWiki\Extension\TabberNeue\Service\TabIdRegistry;
use MediaWiki\Parser\ParserOutput;
use MediaWikiIntegrationTestCase;

/**
 * @group TabberNeue
 * @group Service
 * @coversDefaultClass \MediaWiki\Extension\TabberNeue\Service\TabIdRegistry
 */
class TabIdRegistryTest extends MediaWikiIntegrationTestCase {

	private function makeRegistry( bool $parseTabName = false, bool $addTabPrefix = true ): TabIdRegistry {
		return new TabIdRegistry(
			new TabberOptions( $parseTabName, $addTabPrefix ),
			$this->getServiceContainer()->getTitleParser()
		);
	}

	/**
	 * @covers ::generateUniqueId
	 */
	public function testFirstIdHasNoSuffix(): void {
		$registry = $this->makeRegistry();
		$po = new ParserOutput();

		$id = $registry->generateUniqueId( 'Hello', $po );

		$this->assertSame( 'Hello', $id->base );
		$this->assertSame( 'tabber-Hello', $id->panelId );
	}

	/**
	 * @covers ::generateUniqueId
	 */
	public function testDuplicateIdsGetCounterSuffix(): void {
		$registry = $this->makeRegistry();
		$po = new ParserOutput();

		$first = $registry->generateUniqueId( 'Same', $po );
		$second = $registry->generateUniqueId( 'Same', $po );
		$third = $registry->generateUniqueId( 'Same', $po );

		$this->assertSame( 'Same', $first->base );
		$this->assertSame( 'Same_2', $second->base );
		$this->assertSame( 'Same_3', $third->base );
	}

	/**
	 * A label that equals an ID given to an earlier duplicate gets the next
	 * free suffix, as headings do, rather than a repeated ID.
	 *
	 * @covers ::generateUniqueId
	 */
	public function testSuffixesSkipIdsAlreadyUsed(): void {
		$registry = $this->makeRegistry();
		$po = new ParserOutput();

		$ids = array_map(
			static fn ( string $label ) => $registry->generateUniqueId( $label, $po )->base,
			[ 'A', 'A', 'A_2', 'A' ]
		);

		$this->assertSame( [ 'A', 'A_2', 'A_2_2', 'A_3' ], $ids );
	}

	/**
	 * Each page's parse has its own ParserOutput, so IDs are counted afresh.
	 *
	 * @covers ::generateUniqueId
	 */
	public function testParserOutputsDoNotShareIds(): void {
		$registry = $this->makeRegistry();

		$first = $registry->generateUniqueId( 'Same', new ParserOutput() );
		$second = $registry->generateUniqueId( 'Same', new ParserOutput() );

		$this->assertSame( 'Same', $first->base );
		$this->assertSame( 'Same', $second->base );
	}

	/**
	 * The used IDs are not stored in the ParserOutput, so they don't end up
	 * in the parser cache.
	 *
	 * @covers ::generateUniqueId
	 */
	public function testTheParserOutputIsLeftUnchanged(): void {
		$po = new ParserOutput();
		$before = clone $po;

		$this->makeRegistry()->generateUniqueId( 'Hello', $po );

		$this->assertEquals( $before, $po );
	}

	/**
	 * IDs are made from the label's text the way core makes heading IDs.
	 *
	 * @covers ::generateUniqueId
	 * @dataProvider provideHeadingStyleIds
	 */
	public function testIdsAreMadeLikeHeadingIds( string $labelHtml, string $expected ): void {
		$id = $this->makeRegistry()->generateUniqueId( $labelHtml, new ParserOutput() );

		$this->assertSame( $expected, $id->base );
	}

	public static function provideHeadingStyleIds(): array {
		return [
			'entities are decoded' => [ 'Q&amp;A', 'Q&A' ],
			'quotes are decoded' => [ 'Say &quot;hi&quot;', 'Say_"hi"' ],
			'named entities are decoded' => [ 'caf&eacute;', 'café' ],
			'non-breaking spaces become underscores' => [ 'A&#160;: B', 'A_:_B' ],
			'runs of spaces and underscores collapse' => [ 'a  _ b', 'a_b' ],
			'tags are removed' => [ '<b>Bold</b> label', 'Bold_label' ],
		];
	}

	/**
	 * @covers ::generateUniqueId
	 */
	public function testSpacesBecomeUnderscores(): void {
		$registry = $this->makeRegistry();
		$po = new ParserOutput();

		$id = $registry->generateUniqueId( 'Links and formatting', $po );

		$this->assertSame( 'Links_and_formatting', $id->base );
		$this->assertSame( 'tabber-Links_and_formatting', $id->panelId );
	}

	/**
	 * @covers ::generateUniqueId
	 */
	public function testParseTabNameStripsTags(): void {
		$registry = $this->makeRegistry( parseTabName: true );
		$po = new ParserOutput();

		$id = $registry->generateUniqueId( '<b>Bold</b> label', $po );

		// strip_tags + escape: should not contain <b>
		$this->assertStringNotContainsString( '<', $id->base );
		$this->assertStringNotContainsString( '>', $id->base );
	}

	/**
	 * @covers ::generateUniqueId
	 */
	public function testAddTabPrefixFalseOmitsPrefix(): void {
		$registry = $this->makeRegistry( addTabPrefix: false );
		$po = new ParserOutput();

		$id = $registry->generateUniqueId( 'NoPrefix', $po );

		$this->assertSame( 'NoPrefix', $id->panelId );
		$this->assertSame( 'NoPrefix-label', $id->labelId );
		$this->assertSame( '#NoPrefix', $id->fragment );
	}
}
