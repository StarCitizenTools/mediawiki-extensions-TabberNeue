<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Integration;

use MediaWiki\Page\PageReferenceValue;
use MediaWiki\Parser\ParserOptions;

/**
 * Tab IDs are unique across a page wherever its tabbers come from, and are
 * given in the same order by both parsers.
 *
 * @group TabberNeue
 * @group Database
 * @covers \MediaWiki\Extension\TabberNeue\Service\TabIdRegistry
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberDomBuilder
 */
class TabIdsOnAPageTest extends PageParsingTestCase {

	private const TEMPLATE = 'TabberNeue IDs template';

	protected function setUp(): void {
		parent::setUp();
		$this->editPage( 'Template:' . self::TEMPLATE, "<tabber>\nA=\nfrom a template\n</tabber>" );
	}

	/**
	 * @param string[] $expected
	 * @param string $wikitext
	 * @param string[]|null $legacyExpected If the legacy parser gives the IDs in another order
	 */
	private function assertTabIds( array $expected, string $wikitext, ?array $legacyExpected = null ): void {
		foreach ( [ true, false ] as $useParsoid ) {
			$this->assertSame(
				$useParsoid ? $expected : $legacyExpected ?? $expected,
				$this->getTabIds( $this->parseToHtml( $wikitext, $useParsoid ) ),
				$useParsoid ? 'Parsoid' : 'legacy parser'
			);
		}
	}

	/**
	 * The template is given an argument each time: when a template is used
	 * again without arguments, the legacy parser reuses its first expansion,
	 * tabber and IDs included.
	 */
	public function testTabbersFromTemplatesAreCounted(): void {
		$this->assertTabIds(
			[ 'tabber-A', 'tabber-A_2', 'tabber-A_3' ],
			"<tabber>\nA=\nhere\n</tabber>\n\n{{" . self::TEMPLATE . "|1}}\n\n{{" . self::TEMPLATE . '|2}}'
		);
	}

	/**
	 * A tab gets its ID after its content is rendered, so a tabber inside it
	 * gets its IDs first.
	 */
	public function testATabberInsideATabGetsItsIdsFirst(): void {
		$this->assertTabIds(
			[ 'tabber-A_2', 'tabber-B', 'tabber-A' ],
			"<tabber>\nA=\n{{" . self::TEMPLATE . "}}\n|-|\nB=\nb\n</tabber>"
		);
	}

	public function testTabbertranscludeTabsAreCountedWithTheRest(): void {
		$this->editPage( 'TabberNeue IDs page A', "<tabber>\nA=\non page A\n</tabber>" );
		$this->editPage( 'TabberNeue IDs page B', 'Page B.' );

		$this->assertTabIds(
			[ 'tabber-A', 'tabber-B', 'tabber-A_2', 'tabber-A_3' ],
			"<tabbertransclude>\nTabberNeue IDs page A|A\nTabberNeue IDs page B|B\n</tabbertransclude>\n\n" .
			"<tabber>\nA=\nafter\n</tabber>"
		);
	}

	/**
	 * Parsoid renders a footnote where its <ref> is, and the legacy parser
	 * where <references /> is, so a tabber in a footnote gets its IDs at a
	 * different point.
	 */
	public function testTabbersInFootnotesAreCounted(): void {
		$this->markTestSkippedIfExtensionNotLoaded( 'Cite' );

		$this->assertTabIds(
			[ 'tabber-A_2', 'tabber-B', 'tabber-A' ],
			"<tabber>\nA=\nx<ref>{{" . self::TEMPLATE . "}}</ref>\n|-|\nB=\ny\n</tabber>\n\n<references />",
			[ 'tabber-A', 'tabber-B', 'tabber-A_2' ]
		);
	}

	/**
	 * Each parse starts counting afresh, even when the same parser runs again.
	 */
	public function testEachParseCountsItsOwnIds(): void {
		$services = $this->getServiceContainer();
		$page = PageReferenceValue::localReference( NS_MAIN, 'TabberNeue test' );
		$wikitext = "<tabber>\nA=\nx\n</tabber>";

		foreach ( [ true, false ] as $useParsoid ) {
			$options = ParserOptions::newFromAnon();
			$options->setUseParsoid( $useParsoid );
			$parser = $useParsoid
				? $services->getParsoidParserFactory()->create()
				: $services->getParserFactory()->create();
			foreach ( [ 1, 2 ] as $run ) {
				$this->assertSame(
					[ 'tabber-A' ],
					$this->getTabIds( $parser->parse( $wikitext, $page, $options )->getContentHolderText() ),
					( $useParsoid ? 'Parsoid' : 'legacy parser' ) . ", parse $run"
				);
			}
		}
	}
}
