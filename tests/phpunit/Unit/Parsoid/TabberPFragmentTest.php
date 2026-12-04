<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Unit\Parsoid;

use MediaWiki\Extension\TabberNeue\Parsoid\TabberPFragment;
use MediaWikiUnitTestCase;
use Wikimedia\JsonCodec\JsonCodec;
use Wikimedia\Parsoid\Fragments\PFragment;
use Wikimedia\Parsoid\Fragments\WikitextPFragment;

/**
 * @group TabberNeue
 * @covers \MediaWiki\Extension\TabberNeue\Parsoid\TabberPFragment
 */
class TabberPFragmentTest extends MediaWikiUnitTestCase {

	/**
	 * Parsoid serializes fragments with JsonCodec, and the extension registers
	 * TabberPFragment with it in extension.json.
	 */
	public function testSurvivesJsonRoundTrip(): void {
		PFragment::registerFragmentClass( TabberPFragment::class );
		$codec = new JsonCodec();
		$fragment = new TabberPFragment(
			[
				[ 'label' => 'A', 'content' => 'plain' ],
				[ 'label' => 'B', 'content' => WikitextPFragment::newFromWt( "''wikitext''", null ) ],
			],
			[ 'class' => 'c' ]
		);

		$json = $codec->toJsonString( $fragment, PFragment::hint() );
		$decoded = $codec->newFromJsonString( $json, PFragment::hint() );

		$this->assertInstanceOf( TabberPFragment::class, $decoded );
		$this->assertSame( $json, $codec->toJsonString( $decoded, PFragment::hint() ) );
	}
}
