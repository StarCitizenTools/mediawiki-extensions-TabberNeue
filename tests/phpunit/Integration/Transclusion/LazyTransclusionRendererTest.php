<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Integration\Transclusion;

use MediaWiki\Extension\TabberNeue\Transclusion\LazyTransclusionRenderer;
use MediaWiki\Parser\Parser;
use MediaWiki\Parser\ParserOptions;
use MediaWikiIntegrationTestCase;

/**
 * @group TabberNeue
 * @group Database
 * @group Transclusion
 * @coversDefaultClass \MediaWiki\Extension\TabberNeue\Transclusion\LazyTransclusionRenderer
 */
class LazyTransclusionRendererTest extends MediaWikiIntegrationTestCase {

	private function makeRealParser(): Parser {
		$parser = $this->getServiceContainer()->getParserFactory()->create();
		$parser->setOptions( ParserOptions::newFromAnon() );
		$parser->setOutputType( Parser::OT_HTML );
		$parser->clearState();
		return $parser;
	}

	private function makeRenderer(): LazyTransclusionRenderer {
		return new LazyTransclusionRenderer( $this->getServiceContainer()->getHookContainer() );
	}

	/**
	 * @covers ::render
	 * @covers ::__construct
	 */
	public function testRenderProducesPlaceholderDivWithDataAttributes(): void {
		$page = $this->getExistingTestPage( 'TabberNeueTestLazy_' . uniqid() );
		$title = $page->getTitle();

		$html = $this->makeRenderer()->render( $title, $this->makeRealParser() );

		$this->assertStringContainsString( 'class="tabber__transclusion"', $html );
		$this->assertStringContainsString(
			'data-mw-tabber-page="' . htmlspecialchars( $title->getPrefixedText() ) . '"',
			$html
		);
		// Don't assert the exact revision ID — it depends on the test DB state.
		$this->assertMatchesRegularExpression(
			'/data-mw-tabber-revision="\d+"/',
			$html,
			'Placeholder should expose a numeric revision attribute'
		);
		// The default inner content is a link to the transcluded page.
		$this->assertStringContainsString( 'href=', $html );
	}
}
