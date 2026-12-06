<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Integration\Scribunto;

use MediaWiki\Extension\TabberNeue\Scribunto\LuaLibrary;
use MediaWiki\Extension\TabberNeue\Tests\Integration\PageParsingTestCase;
use MediaWiki\Parser\ParserOutputLinkTypes;
use Wikimedia\TestingAccessWrapper;

/**
 * mw.ext.tabber.render under Parsoid.
 *
 * @group TabberNeue
 * @group Database
 * @covers \MediaWiki\Extension\TabberNeue\Scribunto\LuaLibrary
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberPFragment
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberDomBuilder
 */
class LuaLibraryTest extends PageParsingTestCase {

	private int $moduleCount = 0;

	protected function setUp(): void {
		parent::setUp();
		$this->markTestSkippedIfExtensionNotLoaded( 'Scribunto' );
	}

	/**
	 * Saves a module and returns the wikitext that invokes it.
	 *
	 * @param string $lua The body of the module's function, which gets frame
	 */
	private function invoke( string $lua ): string {
		$name = 'TabberNeue test ' . ++$this->moduleCount;
		$this->editPage( "Module:$name", "local p = {}\nfunction p.main( frame )\n$lua\nend\nreturn p" );
		return "{{#invoke:$name|main}}";
	}

	/**
	 * Returns $text as a Lua string literal.
	 */
	private static function luaString( string $text ): string {
		return '[==[' . $text . ']==]';
	}

	private function assertNoPlaceholders( string $html ): void {
		$this->assertStringNotContainsString( '<!--LINK', $html );
		$this->assertStringNotContainsString( 'UNIQ-', $html );
		$this->assertStringNotContainsString( 'mw:editsection', $html );
	}

	/**
	 * Links, headings and tags in Lua tabs used to keep the placeholders the
	 * legacy parser leaves for them (#418).
	 */
	public function testLinksHeadingsAndTagsInTabsRender(): void {
		$output = $this->parse( $this->invoke(
			'return mw.ext.tabber.render( { { label = "A", content = ' .
			self::luaString( "=== Heading ===\n[[Linked page]] text\n<pre>pre text</pre>" ) . ' } } )'
		) );
		$html = $output->getContentHolderText();

		$this->assertNoPlaceholders( $html );
		$this->assertMatchesRegularExpression( '#<h3\b[^>]*\bid="Heading"[^>]*>Heading</h3>#', $html );
		$this->assertCount( 1, $this->querySelectorAll( $html, '.tabber__panel a[href*="Linked_page"]' ) );
		$this->assertCount( 1, $this->querySelectorAll( $html, '.tabber__panel pre' ) );
		$links = array_map(
			static fn ( array $link ) => $link['link']->getDBkey(),
			$output->getLinkList( ParserOutputLinkTypes::LOCAL )
		);
		$this->assertContains( 'Linked_page', $links );
		$this->assertContains( 'ext.tabberNeue', $output->getModules() );
		$this->assertContains( 'Pages_using_Tabber_parser_tag', $output->getCategoryNames() );
	}

	public function testReferencesInTabsGoInThePageReferenceList(): void {
		$this->markTestSkippedIfExtensionNotLoaded( 'Cite' );

		$html = $this->parseToHtml( $this->invoke( <<<'LUA'
			return mw.ext.tabber.render( {
				{ label = 'A', content = 'a<ref name="n">Named note</ref>' },
				{ label = 'B', content = 'b' .. frame:extensionTag( 'ref', 'Tag note' ) .. '<ref name="n" />' },
			} )
			LUA
		) . "\n<references />" );

		$this->assertNoPlaceholders( $html );
		$notes = array_map(
			static fn ( $note ) => trim( $note->textContent ),
			$this->querySelectorAll( $html, '.mw-references .reference-text' )
		);
		$this->assertSame( [ 'Named note', 'Tag note' ], $notes );
	}

	/**
	 * Lua code can put strip markers in a tab, for example with frame:preprocess().
	 */
	public function testStripMarkersInTabsAreResolved(): void {
		$html = $this->parseToHtml( $this->invoke( <<<'LUA'
			return mw.ext.tabber.render( {
				{ label = 'A', content = frame:preprocess( "<nowiki>[[Not a link]]</nowiki> '''bold'''" ) },
				{ label = 'B', content = frame:extensionTag( 'pre', 'pre text' ) },
				{
					label = 'C',
					content = tostring( mw.html.create( 'span' ):addClass( 'lua-span' ):wikitext( '[[Linked page]]' ) ),
				},
			} )
			LUA
		) );

		$this->assertNoPlaceholders( $html );
		$this->assertStringContainsString( '[[Not a link]]', $html );
		$this->assertCount( 1, $this->querySelectorAll( $html, '.tabber__panel b' ) );
		$this->assertCount( 1, $this->querySelectorAll( $html, '.tabber__panel pre' ) );
		$this->assertCount( 1, $this->querySelectorAll( $html, '.tabber__panel .lua-span a[href*="Linked_page"]' ) );
	}

	public function testStripMarkersInLabelsAreResolvedWhenLabelsAreParsed(): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', true );
		$wikitext = $this->invoke(
			'return mw.ext.tabber.render( { { label = frame:preprocess( ' .
			self::luaString( "<nowiki>''x''</nowiki> '''y'''" ) . ' ), content = "c" } } )'
		);

		$html = $this->parseToHtml( $wikitext );

		$this->assertNoPlaceholders( $html );
		$tab = $this->querySelectorAll( $html, '.tabber__tab' )[0];
		$this->assertSame( "''x'' y", $tab->textContent );
		$this->assertCount( 1, $this->querySelectorAll( $html, '.tabber__tab b' ) );
		$this->assertSame( $this->getTabIds( $this->parseToHtml( $wikitext, false ) ), $this->getTabIds( $html ) );
	}

	/**
	 * Modules may test whether render() returned anything.
	 *
	 * @dataProvider provideTabbersWithoutTabs
	 */
	public function testTabberWithoutTabsReturnsAnEmptyString( string $tabs ): void {
		$wikitext = $this->invoke(
			"local out = mw.ext.tabber.render( $tabs )\nreturn out == '' and 'empty' or 'not empty'"
		);

		$this->assertStringContainsString( '>empty<', $this->parseToHtml( $wikitext ) );
		$this->assertStringContainsString( '>empty', $this->parseToHtml( $wikitext, false ) );
	}

	public static function provideTabbersWithoutTabs(): array {
		return [
			'no tabs' => [ '{}' ],
			'blank labels' => [ "{ { label = '  ', content = 'x' }, { label = '', content = 'y' } }" ],
		];
	}

	public function testTabbersNest(): void {
		$html = $this->parseToHtml( $this->invoke( <<<'LUA'
			local inner = mw.ext.tabber.render( { { label = 'Inner', content = '[[Linked page]]' } } )
			return mw.ext.tabber.render( { { label = 'Outer', content = 'before\n' .. inner .. '\nafter' } } )
			LUA
		) );

		$this->assertNoPlaceholders( $html );
		$this->assertSame( [ 'tabber-Outer', 'tabber-Inner' ], $this->getTabIds( $html ) );
		$this->assertCount( 1, $this->querySelectorAll( $html, '.tabber__panel .tabber a[href*="Linked_page"]' ) );
	}

	public function testNestedTabbersWithTheSameLabelGetUniqueIds(): void {
		$wikitext = $this->invoke( <<<'LUA'
			local inner = mw.ext.tabber.render( { { label = 'Same', content = 'inner' } } )
			local outer = mw.ext.tabber.render( { { label = 'Same', content = 'outer\n' .. inner } } )
			return outer .. '\n\n' .. mw.ext.tabber.render( { { label = 'Same', content = 'after' } } )
			LUA
		);

		$ids = $this->getTabIds( $this->parseToHtml( $wikitext ) );

		$this->assertSame( [ 'tabber-Same_2', 'tabber-Same', 'tabber-Same_3' ], $ids );
		$this->assertSame( $this->getTabIds( $this->parseToHtml( $wikitext, false ) ), $ids );
	}

	/**
	 * Each Lua tabber's strip marker must differ from those of <tabber> tags on
	 * the same page, or one would be rendered in place of the other.
	 */
	public function testLuaAndTagTabbersOnOnePageKeepTheirOwnTabs(): void {
		TestingAccessWrapper::newFromClass( LuaLibrary::class )->parsoidMarkerIndex = 0;
		$lua = $this->invoke(
			'return mw.ext.tabber.render( { { label = "Lua " .. frame.args[1], content = "lua" } } )'
		);
		$wikitext = '';
		foreach ( [ 1, 2, 3 ] as $i ) {
			$wikitext .= "{{#tag:tabber|Tag $i=tag}}\n\n" . str_replace( '|main}}', "|main|$i}}", $lua ) . "\n\n";
		}

		$labels = array_map(
			static fn ( $tab ) => $tab->textContent,
			$this->querySelectorAll( $this->parseToHtml( $wikitext ), '.tabber__tab' )
		);

		$this->assertSame( [ 'Tag 1', 'Lua 1', 'Tag 2', 'Lua 2', 'Tag 3', 'Lua 3' ], $labels );
	}

	/**
	 * Tabs are passed to Parsoid as Lua gave them, not as <tabber> wikitext, so
	 * tab syntax in content stays content.
	 */
	public function testTabSyntaxInContentIsNotSplitIntoTabs(): void {
		$html = $this->parseToHtml( $this->invoke(
			'return mw.ext.tabber.render( { { label = "A", content = ' .
			self::luaString( "one\n|-|Fake=\ntwo\n</tabber>" ) . ' } } )'
		) );

		$this->assertSame( [ 'tabber-A' ], $this->getTabIds( $html ) );
		$panel = $this->querySelectorAll( $html, '.tabber__panel' )[0];
		$this->assertStringContainsString( '|-|Fake=', $panel->textContent );
	}

	public function testTabIdsAreUniqueAcrossLuaAndTagTabbers(): void {
		$lua = $this->invoke( 'return mw.ext.tabber.render( { { label = "A", content = "lua" } } )' );

		$wikitext = "<tabber>\nA=\ntag\n</tabber>\n\n$lua\n\n$lua";

		foreach ( [ true, false ] as $useParsoid ) {
			$this->assertSame(
				[ 'tabber-A', 'tabber-A_2', 'tabber-A_3' ],
				$this->getTabIds( $this->parseToHtml( $wikitext, $useParsoid ) ),
				$useParsoid ? 'Parsoid' : 'legacy parser'
			);
		}
	}

	/**
	 * @dataProvider \MediaWiki\Extension\TabberNeue\Tests\Integration\Parsoid\TabberTagHandlerTest::provideLabels
	 */
	public function testTabIdsMatchTheLegacyParser( bool $parseTabName, string $label ): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', $parseTabName );
		$wikitext = $this->invoke(
			'return mw.ext.tabber.render( { { label = ' . self::luaString( $label ) . ', content = "c" } } )'
		);

		$this->assertSame(
			$this->getTabIds( $this->parseToHtml( $wikitext, false ) ),
			$this->getTabIds( $this->parseToHtml( $wikitext ) )
		);
	}

	/**
	 * @dataProvider \MediaWiki\Extension\TabberNeue\Tests\Integration\Parsoid\TabberTagHandlerTest::provideParseTabName
	 */
	public function testMarkupInLabelsContentAndAttributesIsSanitized( bool $parseTabName ): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', $parseTabName );

		$html = $this->parseToHtml( $this->invoke( <<<'LUA'
			return mw.ext.tabber.render( {
				{
					label = '<script>alert(1)</script>',
					content = '<script>alert(2)</script><img src=x onerror=alert(3)>',
				},
				{ label = '<span onclick=alert(4)>L</span>', content = '<b onmouseover=alert(5)>x</b>' },
				{ label = 'C', content = '[javascript:alert(6) link]' },
			}, {
				onclick = 'alert(7)',
				style = 'background:url(javascript:alert(8))',
				class = 'x" onmouseover="alert(9)',
			} )
			LUA
		) );

		$this->assertNoActiveMarkup( $html );
	}
}
