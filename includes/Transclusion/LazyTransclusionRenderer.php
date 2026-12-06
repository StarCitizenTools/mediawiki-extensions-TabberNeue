<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Transclusion;

use MediaWiki\Extension\TabberNeue\Hook\TabberNeueRenderLazyLoadedTabHook;
use MediaWiki\HookContainer\HookContainer;
use MediaWiki\Html\Html;
use MediaWiki\Linker\LinkRenderer;
use MediaWiki\Title\Title;

/**
 * Renders a lazy-loaded transclusion tab: a placeholder div containing
 * a link to the target page. The frontend JS replaces the placeholder
 * with the parsed content via API call when the tab is selected.
 *
 * Both parsers use it, and it runs the TabberNeueRenderLazyLoadedTab hook,
 * whose handlers can replace the link.
 *
 * @see TabberNeueRenderLazyLoadedTabHook
 */
class LazyTransclusionRenderer {

	public function __construct(
		private readonly HookContainer $hookContainer,
		private readonly LinkRenderer $linkRenderer
	) {
	}

	/**
	 * @param Title $title The transcluded page
	 */
	public function render( Title $title ): string {
		$defaultHtml = $this->linkRenderer->makeLink( $title );
		$result = null;
		$this->hookContainer->run(
			'TabberNeueRenderLazyLoadedTab',
			[ $defaultHtml, $title, &$result ],
			[ 'abortable' => false ]
		);

		return Html::rawElement(
			'div',
			[
				'class' => 'tabber__transclusion',
				'data-mw-tabber-page' => $title->getPrefixedText(),
				'data-mw-tabber-revision' => $title->getLatestRevID(),
			],
			// Phan can't see that handlers may set $result through the reference.
			// @phan-suppress-next-line PhanImpossibleCondition
			is_string( $result ) ? $result : $defaultHtml
		);
	}
}
