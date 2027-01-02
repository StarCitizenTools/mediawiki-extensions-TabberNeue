<?php
/**
 * TabberNeue
 * TabberTranscludeHandler Class
 * Implement <tabbertransclude> tag
 *
 * @package TabberNeue
 * @author  alistair3149, Eric Fortin, Alexia E. Smith, Ciencia Al Poder
 * @license GPL-3.0-or-later
 * @link    https://www.mediawiki.org/wiki/Extension:TabberNeue
 */

declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Handlers;

use MediaWiki\Extension\TabberNeue\DataModel\TabModel;
use MediaWiki\Extension\TabberNeue\DataModel\TransclusionTitleResult;
use MediaWiki\Extension\TabberNeue\Parsing\TabSegmentSplitter;
use MediaWiki\Extension\TabberNeue\Service\TabberRenderer;
use MediaWiki\Extension\TabberNeue\Service\TabIdRegistry;
use MediaWiki\Extension\TabberNeue\Service\TabParser;
use MediaWiki\Extension\TabberNeue\Transclusion\EagerTransclusionRenderer;
use MediaWiki\Extension\TabberNeue\Transclusion\LazyTransclusionRenderer;
use MediaWiki\Extension\TabberNeue\Transclusion\TransclusionTemplateRegistrar;
use MediaWiki\Extension\TabberNeue\Transclusion\TransclusionTitleResolver;
use MediaWiki\Parser\Parser;
use MediaWiki\Parser\PPFrame;

class TabberTranscludeHandler {

	public function __construct(
		private readonly TabberRenderer $renderer,
		private readonly TabSegmentSplitter $splitter,
		private readonly TabParser $tabParser,
		private readonly TabIdRegistry $tabIdRegistry,
		private readonly TransclusionTitleResolver $titleResolver,
		private readonly EagerTransclusionRenderer $eagerRenderer,
		private readonly LazyTransclusionRenderer $lazyRenderer,
		private readonly TransclusionTemplateRegistrar $templateRegistrar,
	) {
	}

	/**
	 * Parser callback for <tabbertransclude> tag
	 */
	public function parserHook( ?string $input, array $args, Parser $parser, PPFrame $frame ): string {
		if ( $input === null ) {
			return '';
		}

		// Every tab gets its ID before any content is made, because the content can
		// hold tabbers, which take IDs too.
		$tabs = [];
		foreach ( $this->splitter->splitTransclude( $input ) as $line ) {
			$label = $this->tabParser->parseLabel( $line->rawLabel, $parser );
			if ( $label !== '' ) {
				$id = $this->tabIdRegistry->generateUniqueId( $label, $parser->getOutput() );
				$tabs[] = [ $id, $label, $this->titleResolver->resolve( $line->pageName ) ];
			}
		}

		$defaultTab = TabberRenderer::resolveDefaultTab( $args, count( $tabs ) );
		$tabModels = [];
		foreach ( $tabs as $i => [ $id, $label, $titleResult ] ) {
			$content = $this->buildTabContent( $titleResult, $parser, $frame, $i === $defaultTab );
			$tabModels[] = new TabModel( $id, $label, $content );
		}

		return $this->renderer->render(
			$tabModels, $args, $parser, TabberRenderer::TABBERTRANSCLUDE_TRACKING_CATEGORY
		);
	}

	/**
	 * Build individual tab content HTML string.
	 */
	private function buildTabContent(
		TransclusionTitleResult $titleResult,
		Parser $parser,
		PPFrame $frame,
		bool $isDefaultTab
	): string {
		if ( !$titleResult->isSuccess() ) {
			return $titleResult->getErrorBoxOrThrow();
		}
		$title = $titleResult->getTitleOrThrow();

		$content = $isDefaultTab
			? $this->eagerRenderer->render( $title, $parser, $frame )
			: $this->lazyRenderer->render( $title );

		$this->templateRegistrar->register( $title, $parser );
		return $content;
	}
}
