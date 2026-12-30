<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Integration\Parsoid;

use MediaWiki\Extension\TabberNeue\Tests\Integration\PageParsingTestCase;
use MediaWiki\Parser\ParserOutputLinkTypes;
use MediaWiki\Title\Title;
use Wikimedia\Parsoid\Core\DOMCompat;
use Wikimedia\Parsoid\DOM\Element;

/**
 * <tabbertransclude> under Parsoid.
 *
 * @group TabberNeue
 * @group Database
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberTranscludeTagHandler
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberDomBuilder
 */
class TabberTranscludeTagHandlerTest extends PageParsingTestCase {

	private const PAGE_A = 'TabberNeue transclude A';
	private const PAGE_B = 'TabberNeue transclude B';

	protected function setUp(): void {
		parent::setUp();
		$this->editPage( self::PAGE_A, "=== Heading A ===\nContent of page A." );
		$this->editPage( self::PAGE_B, "=== Heading B ===\nContent of page B." );
	}

	private static function tabbertransclude( string ...$lines ): string {
		return "<tabbertransclude>\n" . implode( "\n", $lines ) . "\n</tabbertransclude>";
	}

	/**
	 * @return Element[]
	 */
	private function getPanels( string $html ): array {
		return $this->querySelectorAll( $html, '.tabber__panel' );
	}

	/**
	 * Headings on the first tab's page used to keep the legacy parser's section
	 * edit placeholder, which showed their text twice (#413).
	 */
	public function testHeadingsInTheFirstTabShowTheirTextOnce(): void {
		$html = $this->parseToHtml( self::tabbertransclude( self::PAGE_A . '|A', self::PAGE_B . '|B' ) );

		$this->assertStringNotContainsString( 'mw:editsection', $html );
		$firstPanel = $this->getPanels( $html )[0];
		$this->assertSame( 1, substr_count( $firstPanel->textContent, 'Heading A' ) );
		$this->assertStringContainsString( 'Content of page A.', $firstPanel->textContent );
	}

	/**
	 * Other tabs get the same placeholder as with the legacy parser, which the
	 * frontend replaces with the page when the tab is opened.
	 */
	public function testOtherTabsGetThePlaceholderTheLegacyParserGives(): void {
		$wikitext = self::tabbertransclude( self::PAGE_A . '|A', self::PAGE_B . '|B' );
		$placeholder = function ( bool $useParsoid ) use ( $wikitext ): array {
			$element = $this->querySelectorAll(
				$this->parseToHtml( $wikitext, $useParsoid ),
				'.tabber__panel .tabber__transclusion'
			)[0];
			return [
				$element->getAttribute( 'data-mw-tabber-page' ),
				$element->getAttribute( 'data-mw-tabber-revision' ),
				trim( $element->textContent ),
			];
		};

		$expected = [
			self::PAGE_B,
			(string)Title::newFromText( self::PAGE_B )->getLatestRevID(),
			self::PAGE_B,
		];
		$this->assertSame( $expected, $placeholder( true ) );
		$this->assertSame( $expected, $placeholder( false ) );
	}

	/**
	 * As with the legacy parser, the first tab that is kept shows its page,
	 * even when an earlier line was skipped for its empty label, and a first
	 * tab with an error box does not pass that on to the next tab.
	 *
	 * @dataProvider provideWhichTabShowsItsPage
	 */
	public function testTheFirstKeptTabShowsItsPage( array $lines, array $expected ): void {
		foreach ( [ true, false ] as $useParsoid ) {
			$html = $this->parseToHtml( self::tabbertransclude( ...$lines ), $useParsoid );
			$shown = array_map(
				static fn ( Element $panel ) => match ( true ) {
					DOMCompat::querySelector( $panel, '.tabber__transclusion' ) !== null => 'placeholder',
					DOMCompat::querySelector( $panel, '.cdx-message--error' ) !== null => 'error',
					str_contains( $panel->textContent, 'Content of page' ) => 'page',
					default => 'other',
				},
				$this->getPanels( $html )
			);
			$this->assertSame( $expected, $shown, $useParsoid ? 'Parsoid' : 'legacy parser' );
		}
	}

	public static function provideWhichTabShowsItsPage(): array {
		return [
			'empty label first' => [
				[ self::PAGE_A . '|', self::PAGE_B . '|B', self::PAGE_A . '|A' ],
				[ 'page', 'placeholder' ],
			],
			'error first' => [
				[ 'No such page here|Missing', self::PAGE_A . '|A' ],
				[ 'error', 'placeholder' ],
			],
		];
	}

	/**
	 * The tab that shows its page is the one marked as open at first, and tabs
	 * skipped for their empty label do not count.
	 *
	 * @dataProvider provideDefaultTab
	 */
	public function testTheDefaultTabShowsItsPage( string $default, array $lines, int $expected ): void {
		$wikitext = str_replace(
			'<tabbertransclude>', "<tabbertransclude default=$default>", self::tabbertransclude( ...$lines )
		);
		foreach ( [ true, false ] as $useParsoid ) {
			$parser = $useParsoid ? 'Parsoid' : 'legacy parser';
			foreach ( $this->getPanels( $this->parseToHtml( $wikitext, $useParsoid ) ) as $i => $panel ) {
				$this->assertSame(
					$i === $expected,
					DOMCompat::querySelector( $panel, '.tabber__transclusion' ) === null,
					"Page shown in panel $i, $parser"
				);
				$this->assertSame(
					$i === $expected && $i > 0,
					DOMCompat::getClassList( $panel )->contains( 'tabber__panel--default' ),
					"Mark on panel $i, $parser"
				);
			}
		}
	}

	public static function provideDefaultTab(): array {
		$a = self::PAGE_A . '|A';
		$b = self::PAGE_B . '|B';
		$skipped = self::PAGE_A . '|';
		return [
			'second tab' => [ '2', [ $a, $b ], 1 ],
			'second kept tab' => [ '2', [ $skipped, $a, $b ], 1 ],
			'too high once a tab is skipped' => [ '2', [ $a, $skipped ], 0 ],
			'too high' => [ '3', [ $a, $b ], 0 ],
		];
	}

	public function testMissingAndInvalidPagesShowAnErrorBox(): void {
		$wikitext = self::tabbertransclude( 'No such page here|Missing', '[[Invalid]]|Invalid', '|Empty' );

		foreach ( [ true, false ] as $useParsoid ) {
			$panels = $this->getPanels( $this->parseToHtml( $wikitext, $useParsoid ) );
			$this->assertCount( 3, $panels );
			foreach ( $panels as $panel ) {
				$this->assertNotNull( DOMCompat::querySelector( $panel, '.cdx-message--error' ) );
			}
		}
	}

	/**
	 * Editing a transcluded page re-renders this page, so a placeholder's
	 * revision stays current.
	 */
	public function testRecordsEveryTranscludedPageAsATemplate(): void {
		$output = $this->parse( self::tabbertransclude( self::PAGE_A . '|A', self::PAGE_B . '|B' ) );

		$templates = array_map(
			static fn ( array $link ) => $link['link']->getDBkey(),
			$output->getLinkList( ParserOutputLinkTypes::TEMPLATE )
		);
		$this->assertContains( 'TabberNeue_transclude_A', $templates );
		$this->assertContains( 'TabberNeue_transclude_B', $templates );
		$this->assertContains( 'Pages_using_TabberTransclude_parser_tag', $output->getCategoryNames() );
		$this->assertContains( 'ext.tabberNeue', $output->getModules() );
	}

	public function testTabIdsAreCountedWithOtherTabbersOnThePage(): void {
		$wikitext = "<tabber>\nA=\nx\n</tabber>\n\n" .
			self::tabbertransclude( self::PAGE_A . '|A', self::PAGE_B . '|A' );

		$expected = [ 'tabber-A', 'tabber-A_2', 'tabber-A_3' ];
		$this->assertSame( $expected, $this->getTabIds( $this->parseToHtml( $wikitext ) ) );
		$this->assertSame( $expected, $this->getTabIds( $this->parseToHtml( $wikitext, false ) ) );
	}

	/**
	 * As with the legacy parser, every tab gets its ID before any page is
	 * rendered, so a tabber on the first tab's page can't take an ID that a
	 * link to the outer tab expects.
	 */
	public function testOuterTabsGetTheirIdsBeforeTabbersOnTheFirstPage(): void {
		$this->editPage( self::PAGE_A, "<tabber>\nB=\nInner tab on page A.\n</tabber>" );
		$wikitext = self::tabbertransclude( self::PAGE_A . '|A', self::PAGE_B . '|B' );

		$expected = [ 'tabber-A', 'tabber-B', 'tabber-B_2' ];
		$this->assertSame( $expected, $this->getTabIds( $this->parseToHtml( $wikitext ) ) );
		$this->assertSame( $expected, $this->getTabIds( $this->parseToHtml( $wikitext, false ) ) );
	}

	/**
	 * Both parsers render placeholders through LazyTransclusionRenderer, so
	 * TabberNeueRenderLazyLoadedTab handlers apply to both.
	 */
	public function testLazyLoadedTabHookRunsWithBothParsers(): void {
		$this->setTemporaryHook(
			'TabberNeueRenderLazyLoadedTab',
			static function ( string $defaultHtml, Title $title, ?string &$result ): void {
				$result = '<span class="from-hook">From the hook</span>';
			}
		);
		$wikitext = self::tabbertransclude( self::PAGE_A . '|A', self::PAGE_B . '|B' );

		foreach ( [ true, false ] as $useParsoid ) {
			$placeholders = $this->querySelectorAll(
				$this->parseToHtml( $wikitext, $useParsoid ),
				'.tabber__transclusion'
			);
			$parserName = $useParsoid ? 'Parsoid' : 'legacy parser';
			$this->assertCount( 1, $placeholders, $parserName );
			$this->assertSame(
				'From the hook',
				trim( $placeholders[0]->textContent ),
				$parserName
			);
		}
	}

	public function testReferencesInTheFirstTabGoInThePageReferenceList(): void {
		$this->markTestSkippedIfExtensionNotLoaded( 'Cite' );
		$this->editPage( self::PAGE_A, 'Text with a note.<ref>Note from page A.</ref>' );

		$html = $this->parseToHtml(
			self::tabbertransclude( self::PAGE_A . '|A' ) . "\n<references />"
		);

		$notes = $this->querySelectorAll( $html, '.mw-references .reference-text' );
		$this->assertCount( 1, $notes );
		$this->assertSame( 'Note from page A.', trim( $notes[0]->textContent ) );
	}

	public function testMarkupInLabelsPageNamesAndAttributesIsSanitized(): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', true );

		$html = $this->parseToHtml(
			'<tabbertransclude onclick="alert(1)" style="background:url(javascript:alert(2))">' . "\n" .
			self::PAGE_A . "|<script>alert(3)</script>\n" .
			"<script>alert(4)</script>|Label\n" .
			"\" onmouseover=\"alert(5)|<span onclick=alert(6)>Span</span>\n" .
			'</tabbertransclude>'
		);

		$this->assertNoActiveMarkup( $html );
	}
}
