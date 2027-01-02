<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Hook;

use MediaWiki\Title\Title;

/**
 * Handler interface for the TabberNeueRenderLazyLoadedTab hook, which runs when
 * TabberNeue renders the placeholder for a lazy-loaded transclusion tab (every
 * tab except the one that is open at first). Both the legacy parser and Parsoid run it.
 *
 * Handlers set $result to replacement HTML, or leave it null to keep the
 * default unchanged.
 */
interface TabberNeueRenderLazyLoadedTabHook {

	/**
	 * @param string $defaultHtml The HTML the renderer would otherwise emit
	 *   (a link to the transcluded page).
	 * @param Title $title The transcluded page.
	 * @param string|null &$result Set to replacement HTML to override the
	 *   default. Leave null to keep the default (or let a later handler
	 *   decide). It is output as it is, so escape any text in it.
	 */
	public function onTabberNeueRenderLazyLoadedTab(
		string $defaultHtml,
		Title $title,
		?string &$result
	): void;
}
