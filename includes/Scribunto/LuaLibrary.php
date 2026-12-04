<?php

declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Scribunto;

use InvalidArgumentException;
use MediaWiki\Extension\Scribunto\Engines\LuaCommon\LibraryBase;
use MediaWiki\Extension\Scribunto\Engines\LuaCommon\LuaError;
use MediaWiki\Extension\TabberNeue\Parsoid\TabberPFragment;
use MediaWiki\MediaWikiServices;
use MediaWiki\Parser\Parser;
use MediaWiki\Parser\Parsoid\Config\DataAccess;

class LuaLibrary extends LibraryBase {

	/** Numbers the strip markers of tabbers rendered for Parsoid. */
	private static int $parsoidMarkerIndex = 0;

	/**
	 * @inheritDoc
	 */
	public function register(): array {
		$lib = [
			'render' => [ $this, 'render' ],
		];

		return $this->getEngine()->registerInterface( __DIR__ . DIRECTORY_SEPARATOR . 'mw.ext.tabber.lua', $lib, [] );
	}

	/**
	 * Render tabber from Lua data.
	 *
	 * @param mixed $tabData Tab data from Lua.
	 * @param mixed $attributes Attributes for the wrapper element, or null.
	 * @return array
	 * @throws LuaError If the tab data or the attributes are invalid.
	 */
	public function render( $tabData = null, $attributes = null ): array {
		$this->checkType( 'mw.ext.tabber.render', 1, $tabData, 'table' );
		if ( $attributes !== null ) {
			$this->checkType( 'mw.ext.tabber.render', 2, $attributes, 'table' );
		}

		try {
			$args = LuaAttributeNormaliser::normalise( $attributes );
		} catch ( InvalidArgumentException $e ) {
			throw new LuaError( $e->getMessage() );
		}

		$tabs = [];
		foreach ( $tabData as $tab ) {
			if ( !is_array( $tab ) || !isset( $tab['label'] ) || !isset( $tab['content'] ) ) {
				throw new LuaError( 'Tab must be an array with label and content keys' );
			}
			if ( !is_string( $tab['label'] ) || !is_string( $tab['content'] ) ) {
				throw new LuaError( 'Tab label and content must be strings' );
			}
			$tabs[] = [ 'label' => $tab['label'], 'content' => $tab['content'] ];
		}

		$parser = $this->getParser();
		$services = $this->getServices();

		if ( $parser->useParsoidFragments() && $parser->getOutputType() === Parser::OT_PREPROCESS ) {
			return [ $this->renderForParsoid( $tabs, $args, $parser, $services ) ];
		}

		$tabModels = [];
		foreach ( $tabs as $tab ) {
			$tabModel = $services->tabModelBuilder->build( $tab['label'], $tab['content'], $parser );
			if ( $tabModel !== null ) {
				$tabModels[] = $tabModel;
			}
		}

		if ( $tabModels === [] ) {
			return [ '' ];
		}

		$html = $services->tabberRenderer->render( $tabModels, $args, $parser );
		// Wrap in strip marker to prevent parser from double-processing the HTML.
		return [ $parser->insertStripItem( $html ) ];
	}

	/**
	 * Under Parsoid, Lua runs while Parsoid expands templates, before the page
	 * is parsed. Tabs parsed here would keep placeholders for their links,
	 * headings and nested tags that are never filled in (#418). Instead, Parsoid
	 * gets the tabs as a TabberPFragment and renders them with the rest of the
	 * page, as it does a <tabber> tag. Core does the same for headings, in
	 * PPFrame_Hash::expand().
	 *
	 * Tab IDs are given when Parsoid renders the tabber, so they follow the
	 * order of the tabbers on the page. The legacy parser gives them when Lua
	 * calls render(), so the order differs if a module outputs tabbers with the
	 * same labels in another order than it made them.
	 *
	 * @param list<array{label:string,content:string}> $tabs
	 * @param array<string,string> $args
	 * @return string A strip marker for the tabber, or '' if it has no tabs
	 */
	private function renderForParsoid( array $tabs, array $args, Parser $parser, LuaServices $services ): string {
		// Like the legacy path, which modules may test for. A label that is only
		// found to be empty when parsed, like a comment, still gets a marker.
		if ( array_filter( $tabs, static fn ( array $tab ) => trim( $tab['label'] ) !== '' ) === [] ) {
			return '';
		}

		$fragmentTabs = [];
		foreach ( $tabs as $tab ) {
			// Lua may have put strip markers in the tab, for example with
			// frame:preprocess(). Core resolves them as it does for the rest of
			// the #invoke output, so the extension never unstrips them itself.
			$fragmentTabs[] = [
				'label' => $services->options->parseTabName
					? DataAccess::unstripForParsoid( $tab['label'], $parser )
					: $tab['label'],
				'content' => DataAccess::unstripForParsoid( $tab['content'], $parser ),
			];
		}

		// Extension tag markers are "-<name>-" and eight hex digits, so one in that
		// form would collide with a <tabber> tag's marker. The trailing "-" keeps
		// this one apart, as it does core's "-item-" and "-h-" markers.
		$marker = Parser::MARKER_PREFIX . '-tabberneue-lua-' . self::$parsoidMarkerIndex++ . '-' .
			Parser::MARKER_SUFFIX;
		$parser->getStripState()->addParsoidOpaque( $marker, new TabberPFragment( $fragmentTabs, $args ) );
		return $marker;
	}

	private function getServices(): LuaServices {
		$mw = MediaWikiServices::getInstance();
		return new LuaServices(
			$mw->getService( 'TabberNeue.TabModelBuilder' ),
			$mw->getService( 'TabberNeue.TabberRenderer' ),
			$mw->getService( 'TabberNeue.TabberOptions' )
		);
	}
}
