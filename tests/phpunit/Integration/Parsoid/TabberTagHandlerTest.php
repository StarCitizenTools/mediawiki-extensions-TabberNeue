<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Integration\Parsoid;

use MediaWiki\Extension\TabberNeue\Tests\Integration\PageParsingTestCase;
use MediaWiki\Parser\ParserOutputFlags;
use MediaWiki\Parser\ParserOutputLinkTypes;

/**
 * <tabber> under Parsoid.
 *
 * @group TabberNeue
 * @group Database
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberTagHandler
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberDomBuilder
 */
class TabberTagHandlerTest extends PageParsingTestCase {

	/**
	 * Headings in tabs used to keep the legacy parser's section edit link
	 * placeholder, which showed the heading text a second time (#413).
	 */
	public function testHeadingsInTabsShowTheirTextOnce(): void {
		$html = $this->parseToHtml( "<tabber>\nTest 1=\n===heading===\n|-|\nTest 2=\n===heading===\n</tabber>" );

		$this->assertStringNotContainsString( 'mw:editsection', $html );
		$this->assertMatchesRegularExpression( '#<h3\b[^>]*\bid="heading"[^>]*>heading</h3>#', $html );
		$this->assertMatchesRegularExpression( '#<h3\b[^>]*\bid="heading_2"[^>]*>heading</h3>#', $html );
	}

	public function testTabIdsAreUniqueAcrossTabbersOnAPage(): void {
		$tabber = "<tabber>\nFirst=\none\n|-|\nSecond=\ntwo\n</tabber>";

		$html = $this->parseToHtml( "$tabber\n\n$tabber" );

		$this->assertSame(
			[ 'tabber-First', 'tabber-Second', 'tabber-First_2', 'tabber-Second_2' ],
			$this->getTabIds( $html )
		);
	}

	/**
	 * A nested tabber's IDs are counted with the rest of the page's.
	 */
	public function testNestedTabbersWithTheSameLabelGetUniqueIds(): void {
		$wikitext = "<tabber>\nSame=\none\n{{#tag:tabber|Same=two}}\n</tabber>\n\n<tabber>\nSame=\nthree\n</tabber>";

		$ids = $this->getTabIds( $this->parseToHtml( $wikitext ) );

		$this->assertSame( [ 'tabber-Same_2', 'tabber-Same', 'tabber-Same_3' ], $ids );
		$this->assertSame( $this->getTabIds( $this->parseToHtml( $wikitext, false ) ), $ids );
	}

	/**
	 * Links to tabs keep working when a wiki moves from the legacy parser to Parsoid.
	 *
	 * @dataProvider provideLabels
	 */
	public function testTabIdsMatchTheLegacyParser( bool $parseTabName, string $label ): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', $parseTabName );
		$wikitext = "<tabber>\n$label=\ncontent\n</tabber>";

		$this->assertSame(
			$this->getTabIds( $this->parseToHtml( $wikitext, false ) ),
			$this->getTabIds( $this->parseToHtml( $wikitext ) )
		);
	}

	private const LABELS = [
		'plain' => 'Tab 1',
		'ampersand' => 'Q&A',
		'double quotes' => 'Say "hi"',
		'apostrophe' => "Player's stats",
		'greater than' => 'A > B',
		'percent' => '100% sure',
		'non-latin' => '日本語 text',
		'entity' => 'x&amp;y',
		'bold' => "'''Bold''' label",
		'link' => '[[Main Page|Linked]] label',
		'french spacing' => 'A : B',
		'nbsp entity' => 'x&nbsp;y',
		'quote entities' => 'Say &quot;hi&quot;',
		'named entity' => 'caf&eacute;',
		'numeric entity' => 'It&#39;s',
		'space before percent' => '100 %',
		'double space' => 'a  b',
		'underscore' => 'a_b',
	];

	public static function provideLabels(): iterable {
		foreach ( [ false, true ] as $parseTabName ) {
			foreach ( self::LABELS as $name => $label ) {
				$setting = $parseTabName ? 'parsed' : 'unparsed';
				yield "$name, $setting" => [ $parseTabName, $label ];
			}
		}
	}

	public static function provideHeadingLabels(): iterable {
		foreach ( self::LABELS as $name => $label ) {
			yield $name => [ $label ];
		}
	}

	public function testLabelMarkupIsParsedOnlyWhenEnabled(): void {
		$wikitext = "<tabber>\n'''Bold'''=\ncontent\n</tabber>";

		$this->overrideConfigValue( 'TabberNeueParseTabName', false );
		$this->assertStringContainsString( ">'''Bold'''</a>", $this->parseToHtml( $wikitext ) );

		$this->overrideConfigValue( 'TabberNeueParseTabName', true );
		$this->assertMatchesRegularExpression(
			'#<a [^>]*role="tab"[^>]*><b\b[^>]*>Bold</b></a>#',
			$this->parseToHtml( $wikitext )
		);
	}

	/**
	 * Tab IDs are made the way core makes heading IDs, so a tab gets the ID a
	 * heading with the same label gets, after the prefix.
	 *
	 * @dataProvider provideHeadingLabels
	 */
	public function testTabIdsMatchHeadingIds( string $label ): void {
		// Labels are parsed, as headings are.
		$this->overrideConfigValue( 'TabberNeueParseTabName', true );

		foreach ( [ false, true ] as $useParsoid ) {
			$html = $this->parseToHtml( "== $label ==\n<tabber>\n$label=\ncontent\n</tabber>", $useParsoid );
			$heading = $this->querySelectorAll( $html, 'h2' )[0];
			// The legacy parser sets the ID from data-mw-anchor after parsing.
			$headingId = $heading->getAttribute( 'id' ) ?: $heading->getAttribute( 'data-mw-anchor' );
			$this->assertSame(
				'tabber-' . $headingId,
				$this->getTabIds( $html )[0],
				$useParsoid ? 'Parsoid' : 'legacy parser'
			);
		}
	}

	/**
	 * Labels that only set metadata render nothing, so the legacy parser skips
	 * their tabs.
	 */
	public function testTabsWithMetadataOnlyLabelsAreSkipped(): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', true );
		$wikitext = "<tabber>\n[[Category:Tab category]]=\na\n|-|\n__NOTOC__=\nb\n|-|\n" .
			"{{DEFAULTSORT:Sort key}}=\nc\n|-|\nKept=\nd\n</tabber>";

		$this->assertSame( [ 'tabber-Kept' ], $this->getTabIds( $this->parseToHtml( $wikitext ) ) );
		$this->assertSame( [ 'tabber-Kept' ], $this->getTabIds( $this->parseToHtml( $wikitext, false ) ) );
	}

	/**
	 * The tabber's own class must not be mistaken for a tab or a panel.
	 */
	public function testTabberClassDoesNotMoveLabelsOrContent(): void {
		$html = $this->parseToHtml(
			"<tabber class=\"tabber__tab tabber__panel\">\nA=\nfirst\n|-|\nB=\nsecond\n</tabber>"
		);

		$text = static fn ( array $elements ) => array_map( static fn ( $e ) => trim( $e->textContent ), $elements );
		$this->assertSame( [ 'A', 'B' ], $text( $this->querySelectorAll( $html, 'nav > .tabber__tab' ) ) );
		$this->assertSame(
			[ 'first', 'second' ],
			$text( $this->querySelectorAll( $html, '.tabber__section > .tabber__panel' ) )
		);
	}

	/**
	 * A label equal to an ID given to an earlier duplicate gets the next free
	 * suffix, as headings do.
	 */
	public function testSuffixesSkipIdsAlreadyUsed(): void {
		$wikitext = "<tabber>\nA=\n1\n|-|\nA=\n2\n|-|\nA_2=\n3\n</tabber>";

		$expected = [ 'tabber-A', 'tabber-A_2', 'tabber-A_2_2' ];
		$this->assertSame( $expected, $this->getTabIds( $this->parseToHtml( $wikitext ) ) );
		$this->assertSame( $expected, $this->getTabIds( $this->parseToHtml( $wikitext, false ) ) );
	}

	/**
	 * Tab IDs depend on the tabs before them, so re-rendering part of the page
	 * could repeat one.
	 */
	public function testPreventsSelectiveUpdates(): void {
		$output = $this->parse( "<tabber>\nA=\na\n</tabber>" );

		$this->assertTrue( $output->getOutputFlag( ParserOutputFlags::PREVENT_SELECTIVE_UPDATE ) );
	}

	/**
	 * @dataProvider provideParseTabName
	 */
	public function testMarkupInLabelsContentAndAttributesIsSanitized( bool $parseTabName ): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', $parseTabName );

		$html = $this->parseToHtml(
			'<tabber onclick="alert(1)" style="background:url(javascript:alert(2))" ' .
			'class=\'x" onmouseover="alert(3)\'>' .
			"\n<script>alert(4)</script>=\n<script>alert(5)</script><img src=x onerror=alert(6)>\n" .
			"|-|\n<span onclick=alert(7)>Label</span>=\ncontent\n</tabber>"
		);

		$this->assertNoActiveMarkup( $html );
	}

	public static function provideParseTabName(): array {
		return [
			'labels unparsed' => [ false ],
			'labels parsed' => [ true ],
		];
	}

	/**
	 * Parsoid doesn't replace template parameters inside a <tabber> tag, but
	 * {{#tag:tabber}} gets them, as the README suggests for templates.
	 */
	public function testTemplateParametersReachTabsThroughTheTagParserFunction(): void {
		$this->editPage(
			'Template:TabberNeue params',
			'{{#tag:tabber|First={{{1}}}{{!}}-{{!}}Second={{{2}}}}}'
		);
		$wikitext = '{{TabberNeue params|one|two}}';

		foreach ( [ true, false ] as $useParsoid ) {
			$panels = array_map(
				static fn ( $panel ) => trim( $panel->textContent ),
				$this->querySelectorAll( $this->parseToHtml( $wikitext, $useParsoid ), '.tabber__panel' )
			);
			$this->assertSame( [ 'one', 'two' ], $panels, $useParsoid ? 'Parsoid' : 'legacy parser' );
		}
	}

	/**
	 * For Parsoid, MediaWiki turns a {{#tag:tabber}} nested in another back
	 * into <tabber> wikitext, which ends the outer tabber early, unless its
	 * experimental ExtTagPFragment type is on (T391624), as the README suggests.
	 */
	public function testNestedTagParserFunctionsWorkWithExtTagFragments(): void {
		$this->overrideConfigValue( 'ReturnExperimentalPFragmentTypes', [ 'ExtTagPFragment' ] );
		$wikitext = "<tabber>\nOuter=\n{{#tag:tabber|Middle={{#tag:tabber|Inner=deep{{!}}-{{!}}Inner 2=deeper}}" .
			"{{!}}-{{!}}Middle 2=x}}\n</tabber>";

		// In document order: a tabber's tabs come before its panels' content.
		$expected = [ 'tabber-Outer', 'tabber-Middle', 'tabber-Middle_2', 'tabber-Inner', 'tabber-Inner_2' ];
		$this->assertSame( $expected, $this->getTabIds( $this->parseToHtml( $wikitext ) ) );
		$this->assertSame( $expected, $this->getTabIds( $this->parseToHtml( $wikitext, false ) ) );
	}

	public function testWrapAttributeAddsTheWrapClass(): void {
		$html = $this->parseToHtml( "<tabber wrap>\nA=\na\n</tabber>" );

		$this->assertMatchesRegularExpression( '/class="tabber tabber--init tabber--wrap"/', $html );
		$this->assertStringNotContainsString( 'wrap=', $html );
	}

	public function testTabsWithEmptyLabelsAreSkipped(): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', true );

		$html = $this->parseToHtml(
			"<tabber>\n=\nno label\n|-|\n<!-- comment -->=\nblank\n|-|\nKept=\nkept\n</tabber>"
		);

		$this->assertSame( [ 'tabber-Kept' ], $this->getTabIds( $html ) );
		$this->assertCount( 1, $this->querySelectorAll( $html, '.tabber__panel' ) );
	}

	public function testTabberWithoutTabsRendersNoTabber(): void {
		$html = $this->parseToHtml( "<tabber>\nno tabs here\n</tabber>" );

		$this->assertSame( [], $this->querySelectorAll( $html, '.tabber__tab, .tabber__panel' ) );
	}

	public function testRegistersModulesAndTrackingCategory(): void {
		$output = $this->parse( "<tabber>\nA=\n[[Linked page]]\n</tabber>" );

		$this->assertContains( 'ext.tabberNeue', $output->getModules() );
		$this->assertContains( 'ext.tabberNeue.init.styles', $output->getModuleStyles() );
		$this->assertContains( 'Pages_using_Tabber_parser_tag', $output->getCategoryNames() );
		$links = array_map(
			static fn ( array $link ) => $link['link']->getDBkey(),
			$output->getLinkList( ParserOutputLinkTypes::LOCAL )
		);
		$this->assertContains( 'Linked_page', $links );
	}
}
