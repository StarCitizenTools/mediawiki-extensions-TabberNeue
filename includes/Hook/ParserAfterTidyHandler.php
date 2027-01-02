<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Hook;

use MediaWiki\Parser\Hook\ParserAfterTidyHook;
use MediaWiki\Parser\Parser;

/**
 * Removes the empty paragraph that the legacy parser leaves at the start of a
 * tab panel whose content starts with a list.
 *
 * Tab content is wrapped in <p> so that the parser's block pass does not carry
 * list state from one tab into the next (#151, #253). The block pass then
 * leaves an empty <p class="mw-empty-elt"> in front of the list. Skins hide it,
 * but rules for content after a paragraph still match it: Vector 2022's
 * `p + ul { margin-top: -0.5em }` pulls the list above the panel, which clips
 * it. The block pass has already run when this hook runs, so the paragraph has
 * done its job. Parsoid does not create it.
 */
class ParserAfterTidyHandler implements ParserAfterTidyHook {

	/**
	 * A panel's opening tag, as TabberRenderer writes it and tidy serializes
	 * it, with any modifier classes, followed by an empty paragraph.
	 */
	private const EMPTY_PARAGRAPH_AT_PANEL_START =
		'#(<div class="tabber__panel(?: [^"]*)?"(?: [a-z-]+="[^"]*")*>)<p class="mw-empty-elt">\s*</p>#';

	/**
	 * @see https://www.mediawiki.org/wiki/Manual:Hooks/ParserAfterTidy
	 *
	 * @param Parser $parser
	 * @param string &$text
	 */
	public function onParserAfterTidy( $parser, &$text ): void {
		if ( !str_contains( $text, 'tabber__panel' ) ) {
			return;
		}
		$text = preg_replace( self::EMPTY_PARAGRAPH_AT_PANEL_START, '$1', $text ) ?? $text;
	}
}
