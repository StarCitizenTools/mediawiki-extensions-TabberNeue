<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Integration\Transclusion;

use MediaWiki\Extension\TabberNeue\Hook\TabberNeueRenderLazyLoadedTabHook;
use MediaWiki\Extension\TabberNeue\Transclusion\LazyTransclusionRenderer;
use MediaWiki\Title\Title;
use MediaWikiIntegrationTestCase;

/**
 * @group TabberNeue
 * @group Database
 * @group Transclusion
 * @coversDefaultClass \MediaWiki\Extension\TabberNeue\Transclusion\LazyTransclusionRenderer
 */
class LazyTransclusionRendererTest extends MediaWikiIntegrationTestCase {

	private function makeRenderer(): LazyTransclusionRenderer {
		return new LazyTransclusionRenderer(
			$this->getServiceContainer()->getHookContainer(),
			$this->getServiceContainer()->getLinkRenderer()
		);
	}

	/**
	 * @covers ::render
	 * @covers ::__construct
	 */
	public function testRenderProducesPlaceholderDivWithDataAttributes(): void {
		$page = $this->getExistingTestPage( 'TabberNeueTestLazy_' . uniqid() );
		$title = $page->getTitle();

		$html = $this->makeRenderer()->render( $title );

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

	/**
	 * @covers ::render
	 */
	public function testHandlerHtmlReplacesTheLink(): void {
		$title = $this->getExistingTestPage( 'TabberNeueTestLazyHook_' . uniqid() )->getTitle();
		$this->setTemporaryHook(
			'TabberNeueRenderLazyLoadedTab',
			static function ( string $defaultHtml, Title $title, ?string &$result ): void {
				$result = '<span class="from-hook">' . htmlspecialchars( $title->getPrefixedText() ) . '</span>';
			}
		);

		$html = $this->makeRenderer()->render( $title );

		$this->assertStringContainsString(
			'<span class="from-hook">' . htmlspecialchars( $title->getPrefixedText() ) . '</span>',
			$html
		);
		$this->assertStringNotContainsString( 'href=', $html );
	}

	/**
	 * Handlers registered in extension.json are objects, which HookContainer
	 * calls through the method named after the hook.
	 *
	 * @covers ::render
	 */
	public function testHandlerObjectsAreCalled(): void {
		$title = $this->getExistingTestPage( 'TabberNeueTestLazyHook_' . uniqid() )->getTitle();
		$this->setTemporaryHook(
			'TabberNeueRenderLazyLoadedTab',
			new class implements TabberNeueRenderLazyLoadedTabHook {
				public function onTabberNeueRenderLazyLoadedTab(
					string $defaultHtml,
					Title $title,
					?string &$result
				): void {
					$result = '<span class="from-handler-object"></span>';
				}
			}
		);

		$this->assertStringContainsString( 'from-handler-object', $this->makeRenderer()->render( $title ) );
	}
}
