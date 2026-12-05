<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use MediaWiki\Extension\TabberNeue\Parsing\TabSegmentSplitter;
use MediaWiki\Extension\TabberNeue\Service\TabberRenderer;
use MediaWiki\Extension\TabberNeue\Transclusion\LazyTransclusionRenderer;
use MediaWiki\Extension\TabberNeue\Transclusion\TransclusionTitleResolver;
use MediaWiki\Linker\LinkRenderer;
use MediaWiki\Parser\ParserOutput;
use MediaWiki\Title\Title;
use Wikimedia\Parsoid\DOM\DocumentFragment;
use Wikimedia\Parsoid\Ext\ExtensionTagHandler;
use Wikimedia\Parsoid\Ext\ParsoidExtensionAPI;

/**
 * Renders <tabbertransclude> in Parsoid. The legacy parser keeps using
 * TabberTranscludeHandler.
 *
 * As with the legacy parser, the first tab shows its page, and the other tabs
 * show a placeholder that the frontend replaces with the page when the tab is
 * opened. Parsoid parses the first tab's page as part of this page, so its
 * headings and references work as they do anywhere else on it.
 *
 * The TabberNeueRenderLazyLoadedTab hooks take a legacy Parser, so they don't
 * run here: placeholders always show a link to their page.
 */
class TabberTranscludeTagHandler extends ExtensionTagHandler {

	public function __construct(
		private readonly TabSegmentSplitter $splitter,
		private readonly TransclusionTitleResolver $titleResolver,
		private readonly LazyTransclusionRenderer $lazyRenderer,
		private readonly LinkRenderer $linkRenderer,
		private readonly TabberDomBuilder $builder
	) {
	}

	/** @inheritDoc */
	public function sourceToDom( ParsoidExtensionAPI $extApi, string $src, array $extArgs ): DocumentFragment {
		$isFirstTab = true;
		$tabs = [];
		foreach ( $this->splitter->splitTransclude( $src ) as $line ) {
			$titleResult = $this->titleResolver->resolve( $line->pageName );
			$tabs[] = [
				'label' => $line->rawLabel,
				// Made only for tabs whose label is kept, so the first of those
				// is the one that shows its page, as with the legacy parser.
				'content' => function () use ( $extApi, $titleResult, &$isFirstTab ) {
					$isFirst = $isFirstTab;
					$isFirstTab = false;
					if ( !$titleResult->isSuccess() ) {
						return $extApi->htmlToDom( $titleResult->getErrorBoxOrThrow() );
					}
					$title = $titleResult->getTitleOrThrow();
					$this->addTemplate( $extApi, $title );
					return $isFirst
						? sprintf( '{{:%s}}', $title->getPrefixedText() )
						: $extApi->htmlToDom( $this->lazyRenderer->renderPlaceholder(
							$title,
							$this->linkRenderer->makeLink( $title )
						) );
				},
			];
		}

		return $this->builder->build(
			$extApi,
			$tabs,
			$extApi->extArgsToArray( $extArgs ),
			TabberRenderer::TABBERTRANSCLUDE_TRACKING_CATEGORY,
			idsBeforeContent: true
		);
	}

	/**
	 * Records the page as a template, so this page is re-rendered when it is
	 * edited and the placeholder's revision stays current. Parsoid records the
	 * first tab's page itself when it transcludes it, but not the others.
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
