<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Unit\Hook;

use MediaWiki\Extension\TabberNeue\Hook\ParserAfterTidyHandler;
use MediaWiki\Parser\Parser;
use MediaWikiUnitTestCase;

/**
 * @group TabberNeue
 * @covers \MediaWiki\Extension\TabberNeue\Hook\ParserAfterTidyHandler
 */
class ParserAfterTidyHandlerTest extends MediaWikiUnitTestCase {

	private const PANEL = '<div class="tabber__panel" role="tabpanel" tabindex="0" id="tabber-A" ' .
		'aria-labelledby="tabber-A-label">';

	/**
	 * @dataProvider provideHtml
	 */
	public function testRemovesOnlyTheEmptyParagraphAtThePanelStart( string $html, string $expected ): void {
		( new ParserAfterTidyHandler() )->onParserAfterTidy( $this->createNoOpMock( Parser::class ), $html );

		$this->assertSame( $expected, $html );
	}

	public static function provideHtml(): array {
		$emptyParagraph = "<p class=\"mw-empty-elt\">\n</p>";
		$list = "<ul><li>a</li></ul>\n<p class=\"mw-empty-elt\"></p></div>";
		$idWithBracket = '<div class="tabber__panel" role="tabpanel" tabindex="0" id="tabber-A_>_B" ' .
			'aria-labelledby="tabber-A_>_B-label">';

		$defaultPanel = str_replace( 'tabber__panel"', 'tabber__panel tabber__panel--default"', self::PANEL );

		return [
			'at the start of the default panel' => [
				$defaultPanel . $emptyParagraph . $list,
				$defaultPanel . $list,
			],
			'at the start of a panel' => [
				self::PANEL . $emptyParagraph . $list,
				self::PANEL . $list,
			],
			'in every panel' => [
				self::PANEL . $emptyParagraph . $list . self::PANEL . $emptyParagraph . $list,
				self::PANEL . $list . self::PANEL . $list,
			],
			'after a panel whose ID contains ">"' => [
				$idWithBracket . $emptyParagraph . $list,
				$idWithBracket . $list,
			],
			'not after other content in a panel' => [
				self::PANEL . '<p>Text</p>' . $emptyParagraph . $list,
				self::PANEL . '<p>Text</p>' . $emptyParagraph . $list,
			],
			'not when the paragraph has content' => [
				self::PANEL . '<p class="mw-empty-elt">x</p>' . $list,
				self::PANEL . '<p class="mw-empty-elt">x</p>' . $list,
			],
			'not outside a tab panel' => [
				'<div class="other">' . $emptyParagraph . $list,
				'<div class="other">' . $emptyParagraph . $list,
			],
		];
	}
}
