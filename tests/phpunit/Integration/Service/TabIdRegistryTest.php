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

	private function makeParserOutputStub(): ParserOutput {
		// Track extension data via a mutable closure-captured array.
		// Both callbacks must capture $extData by reference so that writes
		// made via setExtensionData are visible to subsequent getExtensionData calls.
		$extData = [];
		$po = $this->createMock( ParserOutput::class );
		$po->method( 'getExtensionData' )
			->willReturnCallback( static function ( $key ) use ( &$extData ) {
				return $extData[ $key ] ?? null;
			} );
		$po->method( 'setExtensionData' )
			->willReturnCallback( static function ( $key, $value ) use ( &$extData ) {
				$extData[ $key ] = $value;
			} );
		return $po;
	}

	/**
	 * @covers ::generateUniqueId
	 */
	public function testFirstIdHasNoSuffix(): void {
		$registry = $this->makeRegistry();
		$po = $this->makeParserOutputStub();

		$id = $registry->generateUniqueId( 'Hello', $po );

		$this->assertSame( 'Hello', $id->base );
		$this->assertSame( 'tabber-Hello', $id->panelId );
	}

	/**
	 * @covers ::generateUniqueId
	 */
	public function testDuplicateIdsGetCounterSuffix(): void {
		$registry = $this->makeRegistry();
		$po = $this->makeParserOutputStub();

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
		$po = $this->makeParserOutputStub();

		$ids = array_map(
			static fn ( string $label ) => $registry->generateUniqueId( $label, $po )->base,
			[ 'A', 'A', 'A_2', 'A' ]
		);

		$this->assertSame( [ 'A', 'A_2', 'A_2_2', 'A_3' ], $ids );
	}

	/**
	 * IDs are made from the label's text the way core makes heading IDs.
	 *
	 * @covers ::generateUniqueId
	 * @dataProvider provideHeadingStyleIds
	 */
	public function testIdsAreMadeLikeHeadingIds( string $labelHtml, string $expected ): void {
		$id = $this->makeRegistry()->generateUniqueId( $labelHtml, $this->makeParserOutputStub() );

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
		$po = $this->makeParserOutputStub();

		$id = $registry->generateUniqueId( 'Links and formatting', $po );

		$this->assertSame( 'Links_and_formatting', $id->base );
		$this->assertSame( 'tabber-Links_and_formatting', $id->panelId );
	}

	/**
	 * @covers ::generateUniqueId
	 */
	public function testParseTabNameStripsTags(): void {
		$registry = $this->makeRegistry( parseTabName: true );
		$po = $this->makeParserOutputStub();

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
		$po = $this->makeParserOutputStub();

		$id = $registry->generateUniqueId( 'NoPrefix', $po );

		$this->assertSame( 'NoPrefix', $id->panelId );
		$this->assertSame( 'NoPrefix-label', $id->labelId );
		$this->assertSame( '#NoPrefix', $id->fragment );
	}
}
