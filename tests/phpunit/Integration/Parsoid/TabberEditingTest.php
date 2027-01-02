<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Integration\Parsoid;

use MediaWiki\Content\WikitextContent;
use MediaWiki\Extension\TabberNeue\Parsing\TabSourceMap;
use MediaWiki\Extension\TabberNeue\Tests\Integration\PageParsingTestCase;
use MediaWiki\Page\PageIdentityValue;
use MediaWiki\Parser\ParserOptions;
use MediaWiki\Registration\ExtensionRegistry;
use MediaWiki\Revision\MutableRevisionRecord;
use MediaWiki\Revision\SlotRecord;
use Wikimedia\Parsoid\Config\PageConfig;
use Wikimedia\Parsoid\Core\ClientError;
use Wikimedia\Parsoid\Core\DOMCompat;
use Wikimedia\Parsoid\Core\SelserData;
use Wikimedia\Parsoid\DOM\Document;
use Wikimedia\Parsoid\DOM\Element;
use Wikimedia\Parsoid\Ext\DOMUtils;
use Wikimedia\Parsoid\Parsoid;

/**
 * Tabs that were edited in Parsoid's HTML, as VisualEditor does.
 *
 * @group TabberNeue
 * @group Database
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberTagHandler
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberDomBuilder
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberDom
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberDiffer
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberSourceSerializer
 */
class TabberEditingTest extends PageParsingTestCase {

	/** With odd spacing, and segments that make no tab */
	private const PAGE = "Top  *x*\n\n<tabber default=2 class='k' >\n\n|-|One =\n*a\n*b\n|-|  \n|-|no label\n" .
		"|-|Two=b  b\n|--|S1=s one\n|---|D1=deep\n|---|D2 = deep2\n|--|S2=\n*s2\n" .
		"|-|Empty=\n|-|Last= z\n</tabber>\n\nEnd";

	public static function provideContent(): iterable {
		yield 'list without spaces' => [ "*one\n*two\n**three\n#x\n;t:d", 'two' ];
		yield 'inline cells' => [ "{|class=wikitable\n!h1!!h2\n|-\n|aa||bb||c\n|d||e\n|}", 'bb' ];
		yield 'text beside a multi-line template' => [ "{{Editing multi\n| a=1\n|b = 2\n\n|c=3}}\n\nText", 'Text' ];
		yield 'text beside an inline template' => [ "x  {{Editing inline|x  = 1}}  ''b'' tail", 'tail' ];
		yield 'template that makes table rows' => [
			"{|class=wikitable\n|a||b\n{{Editing row|z}}\n|c||d\n|}\ntail", 'tail'
		];
		yield 'unfinished table' => [ "intro\n{|class=wikitable\n|a||b", 'intro' ];
		yield 'unclosed tags' => [ "'''bold text\n\n<div>open\n\nlast", 'last' ];
		yield 'comment' => [ "a<!-- c  |x -->b\n\ntail", 'tail' ];
		yield 'html, headings and odd spacing' => [ "==H==\n<small>x</small><br>\n\n\n\n===  I  ===\n tail", 'tail' ];
		yield 'links' => [ "[[Main Page|m]][[File:Nope.png|thumb|10px|  cap]] http://example.org tail", 'tail' ];
		yield 'multibyte text' => [ "日本語  é\n*ü\n\ntail", 'tail' ];
		// Parsoid moves the template's text out of the table, and used to lose the table
		yield 'template text in a table, outside of cells' => [ "{|\n{{Editing inline}}\n|}\n\ntail", 'tail' ];
	}

	/**
	 * @dataProvider provideContent
	 */
	public function testEditsOnlyTheTextThatWasEdited( string $content, string $text ): void {
		$this->createTemplates();
		$wikitext = "Top  x\n<tabber default=1 >\n|-|A=\n*z\n|-|B =$content\n|-|C=\n$content\n</tabber>\nEnd";

		$this->assertSame( $wikitext, $this->edit( $wikitext, static function () {
		} ) );

		$position = strpos( $wikitext, $text, strpos( $wikitext, '|-|B' ) );
		$this->assertSame(
			substr_replace( $wikitext, $text . 'NEW', $position, strlen( $text ) ),
			$this->edit( $wikitext, fn ( Document $doc ) => $this->type( $this->getPanel( $doc, 1 ), $text, 'NEW' ) )
		);
	}

	public static function provideChanges(): iterable {
		yield 'subtab' => [
			[ 'S1=s one' => 'S1=s NEWone' ],
			static fn ( self $test, Document $doc ) => $test->type( $test->getPanel( $doc, 2 ), 's ', 'NEW' ),
		];
		yield 'subtab of a subtab' => [
			[ 'D2 = deep2' => 'D2 = deep2NEW' ],
			static fn ( self $test, Document $doc ) => $test->type( $test->getPanel( $doc, 4 ), 'deep2', 'NEW' ),
		];
		yield 'content before subtabs' => [
			[ 'Two=b  b' => 'Two=b  bNEW' ],
			static fn ( self $test, Document $doc ) => $test->type( $test->getPanel( $doc, 1 ), 'b  b', 'NEW' ),
		];
		yield 'fill an empty tab' => [
			[ "|-|Empty=\n" => "|-|Empty=\nNEW\n" ],
			static function ( self $test, Document $doc ) {
				$test->getPanel( $doc, 6 )->appendChild( $doc->createElement( 'p' ) )->textContent = 'NEW';
			},
		];
		yield 'empty a tab' => [
			[ 'Last= z' => 'Last= ' ],
			static fn ( self $test, Document $doc ) => DOMCompat::replaceChildren( $test->getPanel( $doc, 7 ) ),
		];
		yield 'rename' => [
			[ 'One =' => 'New name =' ],
			static function ( self $test, Document $doc ) {
				$test->getLabel( $doc, 0 )->textContent = 'New name';
			},
		];
		yield 'remove a tab, with the segments after it' => [
			[ "|-|One =\n*a\n*b\n|-|  \n|-|no label\n" => '' ],
			static function ( self $test, Document $doc ) {
				DOMCompat::remove( $test->getLabel( $doc, 0 ) );
				DOMCompat::remove( $test->getPanel( $doc, 0 ) );
			},
		];
		yield 'move a tab to the end' => [
			[ "|-|Empty=\n|-|Last= z\n" => "|-|Last= z\n|-|Empty=\n" ],
			static function ( self $test, Document $doc ) {
				foreach ( [ $test->getPanel( $doc, 6 ), $test->getLabel( $doc, 6 ) ] as $element ) {
					$element->parentNode->appendChild( $element );
				}
			},
		];
		yield 'add a subtab' => [
			[ "*s2\n" => "*s2\n|--|S3=\nNEW\n" ],
			static function ( self $test, Document $doc ) {
				$test->addTab( $test->getPanel( $doc, 5 ), $test->getLabel( $doc, 5 ), 'S3', 'NEW' );
			},
		];
		yield 'text before and after' => [
			[ 'Top  *x*' => 'Top  *x*NEW', "\n\nEnd" => "\n\nEndNEW" ],
			static function ( self $test, Document $doc ) {
				$test->type( DOMCompat::getBody( $doc ), 'Top  *x*', 'NEW' );
				$test->type( DOMCompat::getBody( $doc ), 'End', 'NEW' );
			},
		];
	}

	/**
	 * @dataProvider provideChanges
	 */
	public function testChangesOnlyTheTabThatWasChanged( array $replacements, callable $change ): void {
		$this->assertSame(
			strtr( self::PAGE, $replacements ),
			$this->edit( self::PAGE, fn ( Document $doc ) => $change( $this, $doc ) )
		);
	}

	public function testMakesANewTabber(): void {
		$wikitext = $this->edit( "Top\n\nEnd", static function ( Document $doc ) {
			DOMCompat::getBody( $doc )->appendChild( DOMUtils::parseHTMLToFragment( $doc,
				'<div class="tabber" typeof="mw:Extension/tabber" data-mw-tabber-editable=""' .
				' data-mw=\'{"name":"tabber","attrs":{},"body":{}}\'><header class="tabber__header">' .
				'<nav class="tabber__tabs"><a class="tabber__tab">A</a><a class="tabber__tab">B</a></nav></header>' .
				'<div class="tabber__section"><div class="tabber__panel"><p>x</p></div>' .
				'<div class="tabber__panel"></div></div></div>'
			) );
		} );

		$this->assertStringEndsWith( "<tabber>\n|-|A=\nx\n|-|B=\n\n</tabber>", $wikitext );
	}

	/**
	 * Parsoid does not compare the tabber then, so it cannot tell which tab was edited.
	 */
	public function testKeepsLabelsAndSpacingWhenABlockIsAddedBeforeAnEditedTabber(): void {
		$wikitext = $this->edit( self::PAGE, function ( Document $doc ) {
			$this->type( $this->getPanel( $doc, 7 ), 'z', 'NEW' );
			$tabber = DOMCompat::querySelector( $doc, '.tabber' );
			$tabber->parentNode->insertBefore( $doc->createElement( 'p' ), $tabber )->textContent = 'Added';
		} );

		$start = strpos( self::PAGE, '<tabber' );
		$this->assertStringContainsString(
			str_replace( 'Last= z', 'Last= zNEW', substr( self::PAGE, $start, -strlen( "\n\nEnd" ) ) ),
			$wikitext
		);
	}

	private const ATTACKS = [
		'|-|Evil=boo', "x\n|-|Evil=boo", '|--|Evil=boo', "x\n|--|Evil=boo", "x\n|---|Evil=boo", '|-', '-|Evil=x',
		'|-|-|Evil=x', '</tabber><script>alert(1)</script>', '</TABBER  ><img src=x onerror=alert(1)>',
		'<tabber>|-|Evil=x</tabber>', '{{#tag:tabber|Evil=x}}', '<nowiki>|-|Evil=x</nowiki>', '</nowiki>|-|Evil=x',
		"<nowiki>\n|--|Evil=x</nowiki>", '<nowiki></tabber></nowiki>', '<!-- |-|Evil=x', '&#124;-|Evil=x',
		'[[x||-|Evil=x]]', '{{x||-|Evil=x}}', "\x7f'\"`UNIQ--nowiki-00000001-QINU`\"'\x7f|-|Evil=x", '{|', '|}', '|',
	];

	public static function provideAttacks(): iterable {
		foreach ( self::ATTACKS as $attack ) {
			yield str_replace( "\x7f", '', $attack ) => [ $attack ];
		}
	}

	/**
	 * Labels and content come from whoever edits. They must not make tabs or markup.
	 *
	 * @dataProvider provideAttacks
	 */
	public function testTypedTextMakesNoTabsOrMarkup( string $attack ): void {
		$wikitext = "<tabber>\n|-|A=\nalpha\n\n{|\n|c1||c2\n|}\n* li\n|--|S=\nsub\n|-|B=beta|-|C=gamma\n</tabber>";
		$outline = $this->getLabelOutline( TabSourceMap::outline( substr( $wikitext, 8, -9 ) ) );
		$append = static function ( string $selector ) use ( $attack ): callable {
			return static function ( Document $doc ) use ( $selector, $attack ) {
				DOMCompat::querySelector( $doc, $selector )->appendChild( $doc->createTextNode( $attack ) );
			};
		};
		$edits = [
			'paragraph' => function ( Document $doc ) use ( $attack ) {
				$panel = $this->getPanel( $doc, 0 );
				$panel->insertBefore( $doc->createElement( 'p' ), $panel->firstChild )->textContent = $attack;
			},
			'end of text' => $append( '.tabber__panel p' ),
			'cell' => $append( '.tabber__panel td + td' ),
			'list item' => $append( '.tabber__panel li' ),
			'subtab' => $append( '[data-mw-tabber-subtabs] p' ),
			'split by markup' => static function ( Document $doc ) use ( $attack ) {
				$p = DOMCompat::querySelector( $doc, '.tabber__panel p' );
				DOMCompat::replaceChildren( $p, $attack[0] );
				$p->appendChild( $doc->createElement( 'b' ) )->textContent = substr( $attack, 1, 1 );
				$p->appendChild( $doc->createTextNode( substr( $attack, 2 ) ) );
			},
		];
		foreach ( $edits as $name => $edit ) {
			$result = $this->edit( $wikitext, $edit );
			$this->assertSame( 1, preg_match( '#^\s*<tabber>(.*)</tabber>\s*$#Ds', $result, $matches ), $name );
			$this->assertSame(
				$outline, $this->getLabelOutline( TabSourceMap::outline( $matches[1] ) ), "$name: $result"
			);
			foreach ( [ true, false ] as $useParsoid ) {
				$html = $this->parseToHtml( $result, $useParsoid );
				$this->assertEqualsCanonicalizing(
					[ 'tabber-A', 'tabber-B', 'tabber-C', 'tabber-S' ], $this->getTabIds( $html ), "$name: $result"
				);
				$this->assertNoActiveMarkup( $html );
			}
		}
	}

	private function getLabelOutline( array $outline ): array {
		return array_map( fn ( array $tab ) => [ $tab[0], $this->getLabelOutline( $tab[2] ) ], $outline );
	}

	/**
	 * @dataProvider provideForbiddenLabels
	 */
	public function testRefusesLabelsThatCannotBeWritten( string $label ): void {
		$this->expectException( ClientError::class );
		$this->edit( self::PAGE, function ( Document $doc ) use ( $label ) {
			$this->getLabel( $doc, 2 )->textContent = $label;
		} );
	}

	public static function provideForbiddenLabels(): iterable {
		foreach ( [ '', ' ', 'a=b', 'a|-|b', "a\nb", '</tabber>', 'x</TABBER >' ] as $label ) {
			yield json_encode( $label ) => [ $label ];
		}
	}

	/**
	 * @dataProvider provideOddLabels
	 */
	public function testWritesOddLabels( string $label ): void {
		foreach ( [ 0, 2 ] as $index ) {
			$result = $this->edit( self::PAGE, function ( Document $doc ) use ( $label, $index ) {
				$this->getLabel( $doc, $index )->textContent = $label;
			} );
			$this->assertSame( $label, trim( $this->getLabel( $this->toDom( $result ), $index )->textContent ) );
		}
	}

	public static function provideOddLabels(): iterable {
		foreach ( [ '| a', '-| a', 'a|-', 'a | b', '|--|', '<b>x</b>', "''x''", '{{x}}', '日本', '<!-- x' ] as $label ) {
			yield $label => [ $label ];
		}
	}

	public function testWritesLabelsWithMarkup(): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', true );
		$wikitext = "<tabber>\n|-|'''Bold''' =\na\n|-|[[Main Page|m]]=b\n|-|Plain=c\n</tabber>";

		$this->assertSame(
			str_replace( [ '=b', 'Plain' ], [ '=bNEW', "<nowiki>'''typed'''</nowiki>" ], $wikitext ),
			$this->edit( $wikitext, function ( Document $doc ) {
				$this->type( $this->getPanel( $doc, 1 ), 'b', 'NEW' );
				$this->getLabel( $doc, 2 )->textContent = "'''typed'''";
			} )
		);
	}

	/**
	 * Text that is in a table but not in a cell would be written twice.
	 */
	public function testRefusesEditsToLockedTabs(): void {
		$wikitext = "<tabber>\n|-|A=\n{|\n|-\nloose\n|}\n\ntail\n|-|B=b\n</tabber>";
		$this->assertSame(
			str_replace( 'B=b', 'B=bNEW', $wikitext ),
			$this->edit( $wikitext, fn ( Document $doc ) => $this->type( $this->getPanel( $doc, 1 ), 'b', 'NEW' ) )
		);

		$this->assertTrue( $this->getPanel( $this->toDom( $wikitext ), 0 )->hasAttribute( 'data-mw-tabber-locked' ) );
		$this->expectException( ClientError::class );
		$this->edit( $wikitext, fn ( Document $doc ) => $this->type( $this->getPanel( $doc, 0 ), 'tail', 'NEW' ) );
	}

	public function testKeepsLockedTabsWhenTheTabberWasNotCompared(): void {
		$locked = [ "</li>x", "{|\n|-\nloose\n|}" ];
		$wikitext = $this->edit(
			"<tabber>\n|-|A=$locked[0]\n|-|B=b\n|-|C=$locked[1]\n</tabber>",
			function ( Document $doc ) {
				$this->type( $this->getPanel( $doc, 1 ), 'b', 'NEW' );
				$tabber = DOMCompat::querySelector( $doc, '.tabber' );
				$tabber->parentNode->insertBefore( $doc->createElement( 'p' ), $tabber )->textContent = 'Added';
			}
		);
		$this->assertStringContainsString( "|-|A=$locked[0]\n|-|B=bNEW\n|-|C=$locked[1]\n", $wikitext );
	}

	public static function provideNotEditable(): iterable {
		yield 'template' => [ '{{Editing tabber}}' ];
		yield 'parser function' => [ '{{#tag:tabber|A=a}}' ];
		yield 'template argument' => [ '{{Editing inline|1=<tabber>A=a</tabber>}}' ];
		yield 'self-closed' => [ '<tabber />' ];
		yield 'no tabs' => [ '<tabber>x</tabber>' ];
		yield 'tab that is not shown' => [ '<tabber>[[Category:X]]=a|-|B=b</tabber>' ];
		yield 'splitters disagree' => [ "<tabber>\n|-|A=a\n|--|x\n|---|y=z\n</tabber>" ];
		yield 'Lua' => [ '{{#invoke:Editing|tabs}}' ];
	}

	/**
	 * @dataProvider provideNotEditable
	 */
	public function testOnlyMarksTabbersThatCanBeWrittenBack( string $wikitext ): void {
		if ( str_contains( $wikitext, '#invoke' ) && !ExtensionRegistry::getInstance()->isLoaded( 'Scribunto' ) ) {
			$this->markTestSkipped( 'Needs Scribunto' );
		}
		$this->overrideConfigValue( 'TabberNeueParseTabName', true );
		$this->createTemplates();

		$this->assertNull( DOMCompat::querySelector( $this->toDom( $wikitext ), '[data-mw-tabber-editable]' ) );
		$this->assertSame(
			"$wikitext\n\nendNEW",
			$this->edit( "$wikitext\n\nend", function ( Document $doc ) {
				$this->type( DOMCompat::getBody( $doc ), 'end', 'NEW' );
			} )
		);
	}

	/**
	 * The dialog changes the wikitext in data-mw, and leaves the HTML as it was.
	 */
	public function testUsesTheWikitextInDataMwIfItWasChanged(): void {
		$result = $this->edit( self::PAGE, static function ( Document $doc ) {
			$tabber = DOMCompat::querySelector( $doc, '.tabber' );
			$dataMw = json_decode( $tabber->getAttribute( 'data-mw' ), true );
			$dataMw['body']['extsrc'] = "\n|-|X=from dialog\n";
			$tabber->setAttribute( 'data-mw', json_encode( $dataMw ) );
		} );

		$this->assertMatchesRegularExpression( '#<tabber [^>]*>\n\|-\|X=from dialog\n</tabber>#', $result );
	}

	/**
	 * Clients that send HTML without the page it was made from
	 */
	public function testKeepsTheTabsIfTheOriginalIsNotKnown(): void {
		$doc = $this->toDom( self::PAGE );
		foreach ( DOMCompat::querySelectorAll( $doc, '[data-parsoid]' ) as $element ) {
			$element->removeAttribute( 'data-parsoid' );
		}

		$result = $this->toWikitext( $doc, null );

		$from = strpos( self::PAGE, "\n\n|-|One" );
		$this->assertStringContainsString(
			substr( self::PAGE, $from, strpos( self::PAGE, "\n\nEnd" ) - $from ), $result
		);
	}

	public function testRemovedWikitextInDataMwMeansTheTabsInTheHtml(): void {
		$doc = $this->toDom( "<tabber>\n|-|A=a\n|-|B=\n*b\n</tabber>" );
		$this->type( $this->getPanel( $doc, 0 ), 'a', 'NEW' );
		foreach ( DOMCompat::querySelectorAll( $doc, '[data-parsoid]' ) as $element ) {
			$element->removeAttribute( 'data-parsoid' );
		}
		DOMCompat::querySelector( $doc, '.tabber' )
			->setAttribute( 'data-mw', '{"name":"tabber","attrs":{},"body":{}}' );

		$this->assertSame(
			"<tabber>\n|-|A=\naNEW\n|-|B=\n* b\n</tabber>", trim( $this->toWikitext( $doc, null ) )
		);
	}

	public static function provideUneditedSource(): iterable {
		yield 'subtab lines that make no subtab' => [ "a\n|--|TODO text\n|--|more" ];
		yield 'table row that looks like a subtab marker' => [ "{|\n|a\n|--||x\n|b\n|}\n\ntail" ];
	}

	/**
	 * @dataProvider provideUneditedSource
	 */
	public function testKeepsSourceThatIsNoTab( string $content ): void {
		$wikitext = "<tabber>\n|-|A=$content\n|-|B=b\n</tabber>";

		$this->assertSame(
			str_replace( 'B=b', 'B=bNEW', $wikitext ),
			$this->edit( $wikitext, function ( Document $doc ) {
				$this->type( DOMCompat::querySelector( $doc, '#tabber-B' ), 'b', 'NEW' );
			} )
		);
		if ( str_ends_with( $content, 'tail' ) ) {
			$this->assertSame(
				str_replace( 'tail', 'tailNEW', $wikitext ),
				$this->edit( $wikitext, function ( Document $doc ) {
					$this->type( $this->getPanel( $doc, 0 ), 'tail', 'NEW' );
				} )
			);
		}
	}

	public static function provideOpenMarkup(): iterable {
		yield 'comment' => [ "a\n<!--\n|--|Draft=secret\n-->" ];
		yield 'nowiki' => [ "a\n<nowiki>\n|--|S=s\n</nowiki>" ];
		yield 'element' => [ "a\n<div class=\"x\">\n|--|S=s\n</div>" ];
		yield 'table' => [ "{|\n| a\n|--|S=s\n|}" ];
		yield 'template' => [ "{{Editing inline|\n|--|S=s\n}}" ];
	}

	/**
	 * Markup that is open where the subtabs start can hide them, or go around them.
	 *
	 * @dataProvider provideOpenMarkup
	 */
	public function testSubtabsInOpenMarkupAreNotEditable( string $content ): void {
		$this->createTemplates();
		$wikitext = "<tabber>\n|-|A=$content\n</tabber>";

		$this->assertNull( DOMCompat::querySelector( $this->toDom( $wikitext ), '[data-mw-tabber-editable]' ) );
		$this->assertSame(
			$this->getTabIds( $this->parseToHtml( $wikitext, false ) ),
			$this->getTabIds( $this->parseToHtml( $wikitext ) )
		);
	}

	public function testRefusesATabberInATab(): void {
		$this->expectException( ClientError::class );
		$this->edit( "<tabber>\n|-|A=a\n</tabber>\n\n<tabber>\n|-|X=x\n</tabber>", function ( Document $doc ) {
			$tabber = [ ...DOMCompat::querySelectorAll( $doc, '.tabber' ) ][1];
			$this->getPanel( $doc, 0 )->appendChild( $tabber->cloneNode( true ) );
		} );
	}

	public function testEscapesTextThatWouldStartAList(): void {
		$wikitext = "<tabber>\n|-|A=foo\n|-|B=''x''foo\n|-|C=\n* foo\n</tabber>";
		foreach ( [ '# ', '* ', ': ', '; ', '*' ] as $start ) {
			$result = $this->edit( $wikitext, function ( Document $doc ) use ( $start ) {
				foreach ( [ 'p', 'p', 'li' ] as $i => $name ) {
					$element = DOMCompat::querySelector( $this->getPanel( $doc, $i ), $name );
					DOMCompat::replaceChildren( $element, "{$start}foo" );
				}
			} );
			$html = $this->parseToHtml( $result );
			$this->assertCount( 1, $this->querySelectorAll( $html, 'li, dd, dt' ), $result );
			$this->assertSame(
				array_fill( 0, 3, "{$start}foo" ),
				array_map(
					static fn ( $panel ) => trim( $panel->textContent ),
					$this->querySelectorAll( $html, '.tabber__panel' )
				),
				$result
			);
		}
	}

	/**
	 * @dataProvider provideOddLabels
	 */
	public function testEscapesOddLabelsIfTheyAreWikitext( string $label ): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', true );
		$this->testWritesOddLabels( $label );
	}

	public function testWritesANewTabberWithoutABody(): void {
		$result = $this->edit( "<tabber>\n|-|A=a\n</tabber>", static function ( Document $doc ) {
			$tabber = DOMCompat::querySelector( $doc, '.tabber' );
			$tabber->setAttribute( 'data-mw', '{"name":"tabber","attrs":{}}' );
			$tabber->removeAttribute( 'data-parsoid' );
		} );
		$this->assertStringStartsWith( "<tabber>\n|-|A=", $result );
	}

	public function testKeepsTheSourceOfALockedTabThatIsMoved(): void {
		$locked = "{|\n|-\nloose\n|}";
		$result = $this->edit( "<tabber>\n|-|A=a\n|--|S=$locked\n|--|T=t\n</tabber>", function ( Document $doc ) {
			$label = $this->getLabel( $doc, 1 );
			$panel = $this->getPanel( $doc, 1 );
			$this->getLabel( $doc, 0 )->parentNode->appendChild( $label );
			$this->getPanel( $doc, 0 )->parentNode->appendChild( $panel );
		} );
		$this->assertSame( "<tabber>\n|-|A=a\n|--|T=t\n|-|S=\n$locked\n</tabber>", $result );
	}

	public function testWikitextCannotMarkATabberAsEditable(): void {
		$this->overrideConfigValue( 'TabberNeueParseTabName', true );
		foreach ( [ 'data-tabber-editable', 'data-mw-tabber-editable' ] as $attribute ) {
			$wikitext = "<tabber $attribute=\"1\">\n|-|[[Category:X]]=a\n|-|B=b\n</tabber>\n\nend";
			$result = $this->edit( $wikitext, function ( Document $doc ) {
				$this->type( $this->getPanel( $doc, 0 ), 'b', 'NEW' );
				$this->type( DOMCompat::getBody( $doc ), 'end', 'NEW' );
			} );
			$this->assertStringContainsString( '[[Category:X]]=a', $result );
		}
		foreach ( [ 'data-tabber-subtabs', 'data-mw-tabber-subtabs' ] as $attribute ) {
			$wikitext = "<tabber>\n|-|A=a\n<div $attribute=\"1\">inner</div>\n</tabber>";
			$this->assertSame(
				str_replace( 'inner', 'innerNEW', $wikitext ),
				$this->edit( $wikitext, function ( Document $doc ) {
					$this->type( $this->getPanel( $doc, 0 ), 'inner', 'NEW' );
				} )
			);
		}
	}

	private function createTemplates(): void {
		$this->editPage( 'Template:Editing inline', 'inline {{{1|}}}' );
		$this->editPage( 'Template:Editing multi', "First.\n\n{|\n|a||b\n|}\n* item\nLast." );
		$this->editPage( 'Template:Editing row', "|-\n|t||{{{1|}}}\n" );
		$this->editPage( 'Template:Editing tabber', "<tabber>\n|-|T=from template\n</tabber>" );
		if ( ExtensionRegistry::getInstance()->isLoaded( 'Scribunto' ) ) {
			$this->editPage( 'Module:Editing', 'return { tabs = function() return mw.ext.tabber.render( ' .
				'{ { label = "L", content = "c" } } ) end }' );
		}
	}

	private function getPanel( Document $doc, int $index ): Element {
		return [ ...DOMCompat::querySelectorAll( $doc, '.tabber__panel' ) ][$index];
	}

	private function getLabel( Document $doc, int $index ): Element {
		// Labels of subtabs come after all labels of the tabber they are in.
		$id = DOMCompat::getAttribute( $this->getPanel( $doc, $index ), 'id' );
		return DOMCompat::querySelector( $doc, ".tabber__tab[aria-controls=\"$id\"]" );
	}

	private function addTab( Element $panel, Element $label, string $name, string $content ): void {
		$doc = $panel->ownerDocument;
		foreach ( [ 'tabber__panel' => $panel, 'tabber__tab' => $label ] as $class => $element ) {
			$new = $element->parentNode->appendChild( $doc->createElement( $class === 'tabber__tab' ? 'a' : 'div' ) );
			$new->setAttribute( 'class', $class );
			if ( $element === $label ) {
				$new->textContent = $name;
			} else {
				$new->appendChild( $doc->createElement( 'p' ) )->textContent = $content;
			}
		}
	}

	/**
	 * Types after the first text node that ends with or holds $text.
	 */
	private function type( Element $element, string $text, string $typed ): void {
		foreach ( DOMCompat::querySelectorAll( $element, '*' ) as $child ) {
			foreach ( iterator_to_array( $child->childNodes ) as $node ) {
				if ( $node->nodeType === XML_TEXT_NODE && str_contains( $node->nodeValue, $text ) ) {
					$position = strpos( $node->nodeValue, $text ) + strlen( $text );
					$node->nodeValue = substr_replace( $node->nodeValue, $typed, $position, 0 );
					return;
				}
			}
		}
		$this->fail( "No text \"$text\"" );
	}

	private function edit( string $wikitext, callable $edit ): string {
		$doc = $this->toDom( $wikitext );
		$html = DOMCompat::getOuterHTML( $doc->documentElement );
		$edit( $doc );
		return $this->toWikitext( $doc, new SelserData( $wikitext, $html ), $wikitext );
	}

	private function toDom( string $wikitext ): Document {
		return DOMUtils::parseHTML(
			$this->getParsoid()->wikitext2html( $this->getPageConfig( $wikitext ), [ 'body_only' => false ] )
		);
	}

	private function toWikitext( Document $doc, ?SelserData $original, string $wikitext = '' ): string {
		return $this->getParsoid()->html2wikitext(
			$this->getPageConfig( $wikitext ), DOMCompat::getOuterHTML( $doc->documentElement ), [], $original
		);
	}

	private function getParsoid(): Parsoid {
		$services = $this->getServiceContainer();
		return new Parsoid( $services->getParsoidSiteConfig(), $services->getParsoidDataAccess() );
	}

	private function getPageConfig( string $wikitext ): PageConfig {
		$page = PageIdentityValue::localIdentity( 0, NS_MAIN, 'TabberNeue editing test' );
		$revision = new MutableRevisionRecord( $page );
		$revision->setSlot( SlotRecord::newUnsaved( SlotRecord::MAIN, new WikitextContent( $wikitext ) ) );
		return $this->getServiceContainer()->getParsoidPageConfigFactory()
			->createFromParserOptions(
				ParserOptions::newFromAnon(), $page, $revision
			);
	}
}
