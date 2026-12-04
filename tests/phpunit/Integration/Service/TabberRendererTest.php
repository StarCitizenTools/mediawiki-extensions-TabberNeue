<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Integration\Service;

use MediaWiki\Page\PageReferenceValue;
use MediaWiki\Parser\ParserOptions;
use MediaWikiIntegrationTestCase;

/**
 * The legacy parser adds a section edit link placeholder to every heading in
 * tab content. Core turns it into a link only in legacy parser output, so
 * under Parsoid it stayed in the page and showed the heading text twice (#413).
 * These tests parse whole pages, as a page view does.
 *
 * @group TabberNeue
 * @group Database
 * @coversDefaultClass \MediaWiki\Extension\TabberNeue\Service\TabberRenderer
 */
class TabberRendererTest extends MediaWikiIntegrationTestCase {

	private const TABBER = "<tabber>\nTest 1=\n===heading===\n|-|\nTest 2=\n===heading===\n</tabber>";

	private function parse( string $wikitext, bool $useParsoid ): string {
		$options = ParserOptions::newFromAnon();
		$options->setUseParsoid( $useParsoid );
		$services = $this->getServiceContainer();
		$parser = $useParsoid
			? $services->getParsoidParserFactory()->create()
			: $services->getParserFactory()->create();
		$page = PageReferenceValue::localReference( NS_MAIN, 'TabberNeue headings' );

		return $parser->parse( $wikitext, $page, $options )->getContentHolderText();
	}

	/**
	 * @covers ::render
	 */
	public function testParsoidOutputHasNoSectionEditLinkPlaceholders(): void {
		$html = $this->parse( self::TABBER, true );

		$this->assertStringNotContainsString( 'mw:editsection', $html );
		// Each heading shows its text once, and Parsoid derives its ID from that text.
		$this->assertSame( 2, preg_match_all( '#<h3\b[^>]*>heading</h3>#', $html ) );
		$this->assertStringNotContainsString( 'headingheading', $html );
	}

	/**
	 * Only the parser's own placeholders are removed. One typed in wikitext is
	 * escaped by the parser, so it stays as visible text.
	 *
	 * @covers ::render
	 */
	public function testParsoidOutputKeepsPlaceholdersTypedInWikitext(): void {
		$html = $this->parse(
			"<tabber>\nA=\n===heading===\n" .
				'Typed <mw:editsection page="X" section="1">forged</mw:editsection> text' .
				"\n</tabber>",
			true
		);

		$this->assertStringContainsString( '&lt;mw:editsection page="X" section="1"', $html );
		$this->assertStringContainsString( 'forged', $html );
		$this->assertStringNotContainsString( '<mw:editsection', $html );
	}

	/**
	 * The eager tab of <tabbertransclude> parses another page, whose headings
	 * get placeholders that point to that page.
	 *
	 * @covers ::render
	 */
	public function testParsoidOutputHasNoPlaceholdersFromTranscludedPages(): void {
		$this->insertPage( 'TabberNeue transcluded headings', "==Transcluded heading==\nText" );

		$html = $this->parse(
			"<tabbertransclude>\nTabberNeue transcluded headings|Tab\n</tabbertransclude>",
			true
		);

		$this->assertStringContainsString( 'Transcluded heading', $html );
		$this->assertStringNotContainsString( 'mw:editsection', $html );
	}

	/**
	 * The legacy parser's output keeps the placeholders, because core turns
	 * them into section edit links later on.
	 *
	 * @covers ::render
	 */
	public function testLegacyParserOutputKeepsSectionEditLinkPlaceholders(): void {
		$html = $this->parse( self::TABBER, false );

		$this->assertSame( 2, substr_count( $html, '<mw:editsection ' ) );
	}
}
