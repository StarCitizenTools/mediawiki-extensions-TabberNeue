<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use MediaWiki\Extension\TabberNeue\Parsing\TabSegmentSplitter;
use MediaWiki\Extension\TabberNeue\Service\TabberRenderer;
use MediaWiki\Extension\TabberNeue\Transclusion\LazyTransclusionRenderer;
use MediaWiki\Extension\TabberNeue\Transclusion\TransclusionTitleResolver;
use MediaWiki\Parser\ParserOutput;
use MediaWiki\Title\Title;
use Wikimedia\Parsoid\DOM\DocumentFragment;
use Wikimedia\Parsoid\Ext\ExtensionTagHandler;
use Wikimedia\Parsoid\Ext\ParsoidExtensionAPI;

/**
 * Renders <tabbertransclude> in Parsoid. The legacy parser keeps using
 * TabberTranscludeHandler.
 *
 * As with the legacy parser, the default tab shows its page, and the other tabs
 * show a placeholder that the frontend replaces with the page when the tab is
 * opened. Parsoid parses the default tab's page as part of this page, so its
 * headings and references work as they do anywhere else on it.
 */
class TabberTranscludeTagHandler extends ExtensionTagHandler {

	public function __construct(
		private readonly TabSegmentSplitter $splitter,
		private readonly TransclusionTitleResolver $titleResolver,
		private readonly LazyTransclusionRenderer $lazyRenderer,
		private readonly TabberDomBuilder $builder
	) {
	}

	/** @inheritDoc */
	public function sourceToDom( ParsoidExtensionAPI $extApi, string $src, array $extArgs ): DocumentFragment {
		$args = $extApi->extArgsToArray( $extArgs );
		$lines = $this->splitter->splitTransclude( $src );
		// Counts tabs that turn out to have no label too. If that makes it miss the
		// tab the renderer picks, the frontend loads that tab's page.
		$defaultTab = TabberRenderer::resolveDefaultTab( $args, count( $lines ) );
		$tabIndex = 0;
		$tabs = [];
		foreach ( $lines as $line ) {
			$titleResult = $this->titleResolver->resolve( $line->pageName );
			$tabs[] = [
				'label' => $line->rawLabel,
				// Made only for tabs whose label is kept, so only those are
				// counted, as with the legacy parser.
				'content' => function () use ( $extApi, $titleResult, $defaultTab, &$tabIndex ) {
					$isDefault = $tabIndex++ === $defaultTab;
					if ( !$titleResult->isSuccess() ) {
						return $extApi->htmlToDom( $titleResult->getErrorBoxOrThrow() );
					}
					$title = $titleResult->getTitleOrThrow();
					$this->addTemplate( $extApi, $title );
					return $isDefault
						? sprintf( '{{:%s}}', $title->getPrefixedText() )
						: $extApi->htmlToDom( $this->lazyRenderer->render( $title ) );
				},
			];
		}

		return $this->builder->build(
			$extApi,
			$tabs,
			$args,
			TabberRenderer::TABBERTRANSCLUDE_TRACKING_CATEGORY,
			idsBeforeContent: true
		);
	}

	/**
	 * Records the page as a template, so this page is re-rendered when it is
	 * edited and the placeholder's revision stays current. Parsoid records the
	 * default tab's page itself when it transcludes it, but not the others.
	 * Inside MediaWiki the metadata is a ParserOutput, whose addTemplate() is
	 * not part of Parsoid's interface.
	 */
	private function addTemplate( ParsoidExtensionAPI $extApi, Title $title ): void {
		$metadata = $extApi->getMetadata();
		if ( $metadata instanceof ParserOutput ) {
			$metadata->addTemplate( $title, $title->getArticleID(), $title->getLatestRevID() );
		}
	}
}
