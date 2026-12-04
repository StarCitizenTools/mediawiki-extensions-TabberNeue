<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Service;

use MediaWiki\Extension\TabberNeue\Config\TabberOptions;
use MediaWiki\Extension\TabberNeue\DataModel\TabId;
use MediaWiki\Parser\ParserOutput;
use MediaWiki\Parser\Sanitizer;
use MediaWiki\Title\MalformedTitleException;
use MediaWiki\Title\TitleParser;

/**
 * Allocates unique tab identifiers, tracking already-used IDs in
 * ParserOutput's extension data so duplicates within a single page
 * get a counter suffix.
 *
 * IDs are made the way core makes heading IDs, in Parser::finalizeHeadings()
 * and Parsoid's Headings::genAnchors(), so a tab gets the ID a heading with
 * the same text would. If core changes how it makes heading IDs, tab IDs
 * should follow.
 *
 * Renamed from TabIdGenerator — "Generator" implied pure construction,
 * but this class mutates ParserOutput state. "Registry" is accurate.
 */
class TabIdRegistry {
	public function __construct(
		private readonly TabberOptions $options,
		private readonly TitleParser $titleParser
	) {
	}

	/**
	 * Returns a TabId guaranteed unique within the given ParserOutput.
	 *
	 * @param string $labelHtml The label as HTML
	 */
	public function generateUniqueId( string $labelHtml, ParserOutput $parserOutput ): TabId {
		$usedIds = $parserOutput->getExtensionData( 'tabber-ids' ) ?? [];
		$id = $this->generateUniqueIdAmong( Sanitizer::stripAllTags( $labelHtml ), $usedIds );
		$parserOutput->setExtensionData( 'tabber-ids', $usedIds );
		return $id;
	}

	/**
	 * Returns a TabId unique among $usedIds, and records it there. For callers
	 * that keep track of used IDs themselves.
	 * Like core's heading IDs, a taken ID gets the first free suffix: _2, _3…
	 *
	 * @param string $labelText The label as plain text
	 * @param array<string,true> &$usedIds The IDs used so far
	 */
	public function generateUniqueIdAmong( string $labelText, array &$usedIds ): TabId {
		$base = $this->makeId( $labelText );
		$id = $base;
		for ( $i = 2; isset( $usedIds[$id] ); $i++ ) {
			$id = $base . '_' . $i;
		}
		$usedIds[$id] = true;
		return TabId::build( $id, $this->options->addTabPrefix );
	}

	private function makeId( string $labelText ): string {
		$id = Sanitizer::normalizeSectionNameWhitespace( $labelText );
		// Normalize as a link to the ID would be (T90902), as core does for headings.
		try {
			$id = $this->titleParser->parseTitle( "#$id" )->getFragment();
		} catch ( MalformedTitleException ) {
			// Keep the text, as core does
		}
		return Sanitizer::escapeIdForAttribute( $id, Sanitizer::ID_PRIMARY );
	}
}
