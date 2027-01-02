<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use MediaWiki\Extension\TabberNeue\DataModel\TabSourceSegment;
use MediaWiki\Extension\TabberNeue\Parsing\TabSourceMap;
use Wikimedia\Parsoid\Core\ClientError;
use Wikimedia\Parsoid\DOM\Element;
use Wikimedia\Parsoid\DOM\Node;
use Wikimedia\Parsoid\DOM\Text;
use Wikimedia\Parsoid\Ext\DOMUtils;
use Wikimedia\Parsoid\Ext\ParsoidExtensionAPI;

/**
 * Writes an edited tabber back as wikitext, by replacing parts of its source.
 * What was not edited is copied from there, never generated.
 *
 * Anyone can type tabber syntax into a tab, so these have to hold:
 * 1. Generated content has no `|-|`, and no subtab marker at the start of a line.
 * 2. Generated content has no `</tabber>`. `<nowiki>` protects neither of these.
 * 3. Labels have no `=`, `|-|`, `</tabber>` or line break. They cannot be escaped.
 * 4. Splitting the result gives exactly the tabs that were asked for. Otherwise
 *    the save fails. This also catches what the other rules miss.
 */
class TabberSourceSerializer {

	/**
	 * @param ParsoidExtensionAPI $extApi
	 * @param bool $labelsAreWikitext See $wgTabberNeueParseTabName
	 */
	public function __construct(
		private readonly ParsoidExtensionAPI $extApi,
		private readonly bool $labelsAreWikitext
	) {
	}

	/**
	 * @param Element $tabber
	 * @param ?string $source What is between the tags on the page, null if the
	 *  tabber is new
	 * @param int $offset Where that starts on the page
	 * @return string What to put between the tags
	 * @throws ClientError If there is no wikitext for these tabs
	 */
	public function serialize( Element $tabber, ?string $source, int $offset ): string {
		$segments = $source === null ? [] : TabSourceMap::split( $source );
		[ $wikitext, $outline ] = $this->serializeTabs( $tabber, $source ?? '', $segments, $offset, 0 );
		if ( $source === null ) {
			$wikitext = "\n" . $wikitext;
		}
		if ( TabSourceMap::outline( $wikitext ) !== $outline || preg_match( '#</tabber\s*>#i', $wikitext ) ) {
			throw new ClientError( 'TabberNeue: these tabs cannot be written as wikitext' );
		}
		return $wikitext;
	}

	/**
	 * @param Element $tabber
	 * @param string $source
	 * @param TabSourceSegment[] $segments
	 * @param int $offset
	 * @param int $level
	 * @return array{string,array} Wikitext, and the outline it has to have
	 * @throws ClientError
	 */
	private function serializeTabs(
		Element $tabber, string $source, array $segments, int $offset, int $level
	): array {
		// Segments that make no tab stay after the tab before them.
		$parts = [];
		$originals = [];
		$after = [];
		$last = null;
		foreach ( $segments as $segment ) {
			if ( $segment->label !== null ) {
				$last = $segment->contentStart + $offset;
				$originals[$last] = $segment;
			} elseif ( $last === null ) {
				$parts[] = self::slice( $source, $segment->start, $segment->end );
			} else {
				$after[$last][] = self::slice( $source, $segment->start, $segment->end );
			}
		}
		// The first tab can go without a marker, if it did before. Subtabs cannot.
		if ( $parts === [] && ( $level > 0 || $segments === [] ) ) {
			$parts[] = '';
		}

		$panels = TabberDom::getPanels( $tabber );
		$labels = TabberDom::getLabels( $tabber );
		if ( count( $labels ) !== count( $panels ) ) {
			throw new ClientError( 'TabberNeue: every tab needs a label' );
		}
		$starts = self::matchOriginals( $panels, $originals );
		$outline = [];
		foreach ( $panels as $i => $panel ) {
			$start = $starts[$i] ?? null;
			[ $part, $outline[] ] = $this->serializeTab(
				$panel, $labels[$i], $start === null ? null : $originals[$start], $source, $offset, $level
			);
			array_push( $parts, $part, ...( $start === null ? [] : $after[$start] ?? [] ) );
		}

		$wikitext = array_shift( $parts ) ?? '';
		foreach ( $parts as $part ) {
			// Subtab markers have to be at the start of a line, and `|-` before a
			// marker would become a part of it.
			if (
				$wikitext !== '' && !str_ends_with( $wikitext, "\n" ) &&
				( $level > 0 || str_ends_with( $wikitext, '|-' ) )
			) {
				$wikitext .= "\n";
			}
			$wikitext .= TabSourceMap::marker( $level ) . $part;
		}
		return [ $wikitext, $outline ];
	}

	/**
	 * Finds the segment each panel came from. A copied panel has the same range as
	 * its original. That range goes to the one that Parsoid compared, if any.
	 *
	 * @param Element[] $panels
	 * @param array<int,TabSourceSegment> $originals
	 * @return array<int,int> Keys of $originals
	 */
	private static function matchOriginals( array $panels, array $originals ): array {
		$starts = [];
		foreach ( [ true, false ] as $compared ) {
			foreach ( $panels as $i => $panel ) {
				$start = TabberDom::getSourceRange( $panel )[0] ?? null;
				if (
					$start !== null && isset( $originals[$start] ) &&
					( TabberDiffer::getResult( $panel ) !== null ) === $compared
				) {
					$starts[$i] = $start;
					unset( $originals[$start] );
				}
			}
		}
		return $starts;
	}

	/**
	 * @return array{string,array} What follows the marker, and its outline
	 */
	private function serializeTab(
		Element $panel, Element $labelElement, ?TabSourceSegment $segment, string $source, int $offset, int $level
	): array {
		$changes = TabberDiffer::getResult( $panel );
		$subtabs = TabberDom::detachSubtabs( $panel );

		if ( !$segment ) {
			$label = $this->serializeLabel( $labelElement );
			$content = $this->serializeContent( $panel, false, $level );
			$wikitext = self::getSpaceBefore( $label ) . "$label=\n$content\n";
		} else {
			$label = $segment->label ?? '';
			if ( $changes ? $changes['label'] ?? true : trim( $labelElement->textContent ) !== $label ) {
				$label = $this->serializeLabel( $labelElement );
			}
			// Editors leave locked panels alone, and the differ refuses edits to them.
			$isContentKept = $changes ?
				!( $changes['content'] ?? true ) :
				$panel->hasAttribute( TabberDom::LOCKED_ATTRIBUTE );
			$content = $isContentKept ?
				self::slice( $source, $segment->contentStart, $segment->contentEnd ) :
				$this->serializeContent( $panel, $changes !== null, $level );

			$wikitext = self::slice( $source, $segment->start, $segment->labelStart ) .
				( $label === $segment->label ? '' : self::getSpaceBefore( $label ) ) .
				$label .
				self::slice( $source, $segment->labelEnd, $segment->bodyStart );
			if ( $segment->contentEnd === $segment->contentStart && $content !== '' ) {
				$wikitext .= "\n$content\n";
			} else {
				$wikitext .= self::slice( $source, $segment->bodyStart, $segment->contentStart ) .
					$content .
					self::slice( $source, $segment->contentEnd, $segment->bodyEnd );
			}
		}

		$subOutline = [];
		if ( $subtabs ) {
			[ $subWikitext, $subOutline ] = $this->serializeTabs(
				$subtabs, $source, $segment ? $segment->subtabs : [], $offset, $level + 1
			);
			if ( $subWikitext !== '' && !str_ends_with( $wikitext, "\n" ) ) {
				$wikitext .= "\n";
			}
			$wikitext .= $subWikitext;
		}
		return [ $wikitext, [ $label, $content, $subOutline ] ];
	}

	private static function slice( string $source, int $from, int $to ): string {
		return substr( $source, $from, $to - $from );
	}

	/**
	 * Right after a subtab marker, this start of a label would make it a table row.
	 */
	private static function getSpaceBefore( string $label ): string {
		return preg_match( '/^:?-*:?\|/', $label ) ? ' ' : '';
	}

	/**
	 * @throws ClientError
	 */
	private function serializeLabel( Element $element ): string {
		$label = trim( $this->labelsAreWikitext ?
			$this->extApi->domChildrenToWikitext( $element, ParsoidExtensionAPI::IN_IMG_CAPTION ) :
			$element->textContent
		);
		// The same as forbiddenInLabel in ve.ui.MWTabberDialog.js
		if ( $label === '' || preg_match( '/[=\r\n]|\|-\||<\/tabber/i', $label ) ) {
			throw new ClientError( "TabberNeue: a tab cannot have the label \"$label\"" );
		}
		return $label;
	}

	private function serializeContent( Element $panel, bool $isCompared, int $level ): string {
		self::escapeText( $panel, $isCompared );
		if ( $isCompared ) {
			// Only this way does Parsoid copy what was not edited. It is meant for
			// captions, and galleries use it too.
			$wikitext = $this->extApi->domChildrenToWikitext( $panel, ParsoidExtensionAPI::IN_IMG_CAPTION );
		} else {
			$fragment = $this->extApi->getTopLevelDoc()->createDocumentFragment();
			DOMUtils::migrateChildren( $panel, $fragment );
			$options = [];
			$wikitext = $this->extApi->domToWikitext( $options, $fragment );
		}
		return self::escapeTabberSyntax( trim( $wikitext ), $level );
	}

	/**
	 * Outside of `<nowiki>`, a pipe can be a part of a table or a template, so it
	 * has to stay one, and `<nowiki/>` breaks up the marker. Inside, that would
	 * show as text, but entities work.
	 */
	private static function escapeTabberSyntax( string $wikitext, int $level ): string {
		$wikitext = preg_replace( '#</(?=tabber[\s>])#i', '&lt;/', $wikitext );
		$wikitext = preg_replace_callback(
			'#<nowiki>.*?</nowiki>#s',
			static fn ( array $match ): string => preg_replace( '/\|(?=-+\|)/', '&#124;', $match[0] ),
			$wikitext
		);
		$wikitext = preg_replace( '/\|(?=-\|)/', '|<nowiki/>', $wikitext );
		return preg_replace( '/^(?=\|-{2,' . ( $level + 2 ) . '}\|)/m', '<nowiki/>', $wikitext );
	}

	/**
	 * Escapes what Parsoid leaves as it is:
	 * - `<!--`, which would hide the rest of the tab, and its subtabs
	 * - in captions, text that would start a list
	 *
	 * Nodes that were not edited are copied, so this has no effect on them.
	 */
	private static function escapeText( Node $node, bool $isCaption ): void {
		foreach ( DOMUtils::childNodes( $node ) as $child ) {
			if ( $child instanceof Text ) {
				$isLineStart = !$child->previousSibling &&
					in_array( DOMUtils::nodeName( $node ), [ 'p', 'div' ], true );
				$lineStart = $isLineStart ? '(?:^|(?<=\n))' : '(?<=\n)';
				self::wrapInNowiki( $child, $isCaption ? "<!--|{$lineStart}[ \\t]*[*#:;]" : '<!--' );
			} elseif (
				$child instanceof Element && !$child->hasAttribute( 'about' ) &&
				!DOMUtils::hasTypeOf( $child, 'mw:Nowiki' )
			) {
				self::escapeText( $child, $isCaption );
			}
		}
	}

	private static function wrapInNowiki( Text $text, string $pattern ): void {
		$parts = preg_split( "/($pattern)/", $text->nodeValue ?? '', -1, PREG_SPLIT_DELIM_CAPTURE );
		if ( count( $parts ) === 1 ) {
			return;
		}
		$doc = $text->ownerDocument;
		foreach ( $parts as $i => $part ) {
			$node = $doc->createTextNode( $part );
			if ( $i % 2 === 1 ) {
				$nowiki = $doc->createElement( 'span' );
				$nowiki->setAttribute( 'typeof', 'mw:Nowiki' );
				$nowiki->appendChild( $node );
				$node = $nowiki;
			}
			$text->parentNode->insertBefore( $node, $text );
		}
		$text->parentNode->removeChild( $text );
	}
}
