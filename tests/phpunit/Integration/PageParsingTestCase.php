<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Tests\Integration;

use MediaWiki\Page\PageReferenceValue;
use MediaWiki\Parser\ParserOptions;
use MediaWiki\Parser\ParserOutput;
use MediaWikiIntegrationTestCase;
use Wikimedia\Parsoid\Core\DOMCompat;
use Wikimedia\Parsoid\DOM\Element;
use Wikimedia\Parsoid\Utils\DOMUtils;

/**
 * Parses whole pages, as a page view does, with Parsoid or the legacy parser.
 */
abstract class PageParsingTestCase extends MediaWikiIntegrationTestCase {

	protected function parse( string $wikitext, bool $useParsoid = true ): ParserOutput {
		$options = ParserOptions::newFromAnon();
		$options->setUseParsoid( $useParsoid );
		$services = $this->getServiceContainer();
		$parser = $useParsoid
			? $services->getParsoidParserFactory()->create()
			: $services->getParserFactory()->create();
		$page = PageReferenceValue::localReference( NS_MAIN, 'TabberNeue test' );

		return $parser->parse( $wikitext, $page, $options );
	}

	protected function parseToHtml( string $wikitext, bool $useParsoid = true ): string {
		return $this->parse( $wikitext, $useParsoid )->getContentHolderText();
	}

	/**
	 * @return Element[]
	 */
	protected function querySelectorAll( string $html, string $selector ): array {
		return [ ...DOMCompat::querySelectorAll( DOMUtils::parseHTML( $html ), $selector ) ];
	}

	/**
	 * @return string[] The aria-controls value of each tab
	 */
	protected function getTabIds( string $html ): array {
		return array_map(
			static fn ( Element $tab ) => $tab->getAttribute( 'aria-controls' ),
			$this->querySelectorAll( $html, '.tabber__tab' )
		);
	}

	/**
	 * Fails if any element runs script: script and img elements, event
	 * handler attributes, and javascript: URLs.
	 */
	protected function assertNoActiveMarkup( string $html ): void {
		$this->assertSame( [], $this->querySelectorAll( $html, 'script, img' ) );
		foreach ( $this->querySelectorAll( $html, '*' ) as $element ) {
			foreach ( $element->attributes as $attribute ) {
				$this->assertStringStartsNotWith( 'on', $attribute->name );
				if ( $attribute->name !== 'data-mw' ) {
					// data-mw holds wikitext source, for editing; Parsoid escapes it.
					$this->assertStringNotContainsString( 'javascript:', $attribute->value );
				}
			}
		}
	}
}
