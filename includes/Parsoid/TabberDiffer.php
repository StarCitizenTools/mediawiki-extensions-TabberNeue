<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use Wikimedia\Parsoid\Core\ClientError;
use Wikimedia\Parsoid\Core\DOMCompat;
use Wikimedia\Parsoid\DOM\Comment;
use Wikimedia\Parsoid\DOM\Element;
use Wikimedia\Parsoid\Ext\DOMDataUtils;
use Wikimedia\Parsoid\Ext\DOMUtils;
use Wikimedia\Parsoid\Ext\ParsoidExtensionAPI;

/**
 * Finds out which tabs of a tabber were edited, for TabberSourceSerializer.
 */
class TabberDiffer {

	private const TAG_DATA_KEY = 'TabberNeue';

	/**
	 * @param ParsoidExtensionAPI $extApi
	 * @param callable(Element,Element):bool $domDiff Compares the children of two
	 *  elements, and marks what changed so that Parsoid can copy the rest
	 */
	public function __construct(
		private readonly ParsoidExtensionAPI $extApi,
		private $domDiff
	) {
	}

	/**
	 * What the comparison found for a panel. Null if the panel is new, or if
	 * Parsoid did not compare its tabber, which happens when a block was added
	 * right before a tabber that was edited as well.
	 *
	 * @return ?array{label:bool,content:bool} Whether these changed
	 */
	public static function getResult( Element $panel ): ?array {
		// Not an attribute, which the HTML that a client sends could have too
		/** @var ?array{label:bool,content:bool} $result */
		$result = DOMDataUtils::getDataParsoid( $panel )->getTemp()->getTagData( self::TAG_DATA_KEY );
		'@phan-var ?array{label:bool,content:bool} $result';
		return $result;
	}

	/**
	 * Compares each tab with the tab it was before, wherever it is now.
	 *
	 * @return bool Whether anything changed
	 * @throws ClientError If an edit would lose or repeat text
	 */
	public function diff( Element $originalTabber, Element $tabber ): bool {
		$originals = [];
		$originalLabels = TabberDom::getLabels( $originalTabber );
		foreach ( TabberDom::getPanels( $originalTabber ) as $i => $panel ) {
			$originals[DOMCompat::getAttribute( $panel, 'id' ) ?? ''] = [ $i, $panel, $originalLabels[$i] ];
		}

		$panels = TabberDom::getPanels( $tabber );
		$labels = TabberDom::getLabels( $tabber );
		$changed = count( $panels ) !== count( $originals );
		foreach ( $panels as $i => $panel ) {
			$id = DOMCompat::getAttribute( $panel, 'id' ) ?? '';
			if ( !isset( $originals[$id] ) || !isset( $labels[$i] ) ) {
				$changed = true;
				continue;
			}
			[ $originalIndex, $originalPanel, $originalLabel ] = $originals[$id];
			unset( $originals[$id] );

			$labelChanged = $this->isLabelChanged( $originalLabel, $labels[$i] );
			$subtabsChanged = $this->isSubtabsChanged( $originalPanel, $panel );
			$contentChanged = $this->isContentChanged( $originalPanel, $panel );
			DOMDataUtils::getDataParsoid( $panel )->getTemp()->setTagData(
				self::TAG_DATA_KEY, [ 'label' => $labelChanged, 'content' => $contentChanged ]
			);
			$changed = $changed || $originalIndex !== $i || $labelChanged || $subtabsChanged || $contentChanged;
		}
		return $changed;
	}

	private function isLabelChanged( Element $original, Element $label ): bool {
		return trim( $original->textContent ) !== trim( $label->textContent ) ||
			// Labels can have markup, see $wgTabberNeueParseTabName
			(
				( DOMCompat::getFirstElementChild( $original ) || DOMCompat::getFirstElementChild( $label ) ) &&
				( $this->domDiff )( $original, $label )
			);
	}

	private function isSubtabsChanged( Element $originalPanel, Element $panel ): bool {
		$original = TabberDom::getSubtabs( $originalPanel );
		$subtabs = TabberDom::getSubtabs( $panel );
		return $original && $subtabs ? $this->diff( $original, $subtabs ) : $original !== $subtabs;
	}

	/**
	 * @throws ClientError
	 */
	private function isContentChanged( Element $originalPanel, Element $panel ): bool {
		TabberDom::detachSubtabs( $originalPanel );
		$subtabs = TabberDom::detachSubtabs( $panel );
		$changed = ( $this->domDiff )( $originalPanel, $panel );
		if ( $changed ) {
			$this->assertEditable( $originalPanel );
		}
		if ( $subtabs ) {
			$panel->appendChild( $subtabs );
		}
		return $changed;
	}

	/**
	 * @throws ClientError
	 */
	private function assertEditable( Element $originalPanel ): void {
		if ( $originalPanel->hasAttribute( TabberDom::LOCKED_ATTRIBUTE ) ) {
			throw new ClientError( 'TabberNeue: this tab can only be edited as wikitext' );
		}
		$range = TabberDom::getSourceRange( $originalPanel );
		if ( !$range ) {
			return;
		}
		[ $start, $end ] = $range;
		$source = substr( $this->extApi->getPageConfig()->getPageMainContent(), $start, $end - $start );
		$lost = self::getTextWithoutNode( $originalPanel, $source, $start );
		if ( $lost !== '' ) {
			throw new ClientError( "TabberNeue: editing this tab would lose text: $lost" );
		}
	}

	/**
	 * The parts of a panel's source that none of its nodes came from. Parsoid
	 * writes an edited tab node by node, so it would leave these out.
	 */
	private static function getTextWithoutNode( Element $panel, string $source, int $start ): string {
		foreach ( DOMUtils::childNodes( $panel ) as $node ) {
			if ( $node instanceof Comment ) {
				$source = preg_replace_callback(
					'/<!--.*?-->/s',
					static fn ( array $match ): string => str_repeat( ' ', strlen( $match[0] ) ),
					$source
				);
			}
			$range = $node instanceof Element ? TabberDom::getSourceRange( $node ) : null;
			if ( $range ) {
				$from = max( 0, $range[0] - $start );
				$length = min( $range[1] - $start, strlen( $source ) ) - $from;
				if ( $length > 0 ) {
					$source = substr_replace( $source, str_repeat( ' ', $length ), $from, $length );
				}
			}
		}
		return trim( $source );
	}
}
