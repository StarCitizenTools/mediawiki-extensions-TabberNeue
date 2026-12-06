<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Transclusion;

use MediaWiki\Extension\TabberNeue\Hook\TabberNeueRenderLazyLoadedTabHook;
use MediaWiki\HookContainer\HookContainer;
use MediaWiki\Html\Html;
use MediaWiki\Parser\Parser;
use MediaWiki\Title\Title;

/**
 * Renders a lazy-loaded transclusion tab: a placeholder div containing
 * a link to the target page. The frontend JS replaces the placeholder
 * with the parsed content via API call when the tab is selected.
 *
 * Fires the typed TabberNeueRenderLazyLoadedTabHook, and records the
 * tabberneuelazyupdated cache option when a handler changes the HTML.
 */
class LazyTransclusionRenderer {

	public function __construct(
		private readonly HookContainer $hookContainer
	) {
	}

	public function render( Title $title, Parser $parser ): string {
		$defaultHtml = $parser->getLinkRenderer()->makeLink( $title, null );
		$resultHtml = $this->dispatchHooks( $defaultHtml, $title, $parser );

		if ( $resultHtml !== $defaultHtml ) {
			$parser->getOutput()->recordOption( 'tabberneuelazyupdated' );
		}

		return $this->renderPlaceholder( $title, $resultHtml );
	}

	/**
	 * The placeholder the frontend replaces with the page's content. Under
	 * Parsoid, TabberTranscludeTagHandler uses it directly with a link to the
	 * page as $innerHtml, because the hooks above take a legacy Parser.
	 *
	 * @param Title $title The transcluded page
	 * @param string $innerHtml HTML shown until the content loads
	 */
	public function renderPlaceholder( Title $title, string $innerHtml ): string {
		return Html::rawElement(
			'div',
			[
				'class' => 'tabber__transclusion',
				'data-mw-tabber-page' => $title->getPrefixedText(),
				'data-mw-tabber-revision' => $title->getLatestRevID(),
			],
			$innerHtml
		);
	}

	/**
	 * The typed hook interface uses a by-reference $result parameter
	 * (MediaWiki hook convention for value-returning hooks) rather than
	 * a PHP return value, so dispatch is compatible with HookContainer::run().
	 */
	private function dispatchHooks( string $defaultHtml, Title $title, Parser $parser ): string {
		$typedResult = null;
		$this->hookContainer->run(
			TabberNeueRenderLazyLoadedTabHook::class,
			[ $defaultHtml, $title, $parser, &$typedResult ],
			[ 'abortable' => false ]
		);
		// Phan can't see through HookContainer::run's by-reference parameter:
		// hook handlers may set $typedResult to a string, but Phan's flow analysis
		// only sees the null initialization.
		// @phan-suppress-next-line PhanImpossibleCondition
		return is_string( $typedResult ) ? $typedResult : $defaultHtml;
	}
}
