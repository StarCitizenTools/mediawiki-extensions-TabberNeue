<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use MediaWiki\Extension\TabberNeue\Parsing\TabSegmentSplitter;
use Wikimedia\Parsoid\DOM\DocumentFragment;
use Wikimedia\Parsoid\Ext\ExtensionTagHandler;
use Wikimedia\Parsoid\Ext\ParsoidExtensionAPI;

/**
 * Renders <tabber> in Parsoid. The legacy parser keeps using TabberHandler.
 */
class TabberTagHandler extends ExtensionTagHandler {

	public function __construct(
		private readonly TabSegmentSplitter $splitter,
		private readonly TabberDomBuilder $builder
	) {
	}

	/** @inheritDoc */
	public function sourceToDom( ParsoidExtensionAPI $extApi, string $src, array $extArgs ): DocumentFragment {
		$tabs = [];
		foreach ( $this->splitter->splitTabber( $src ) as $segment ) {
			$tabs[] = [ 'label' => $segment->rawLabel, 'content' => $segment->rawContent ];
		}
		return $this->builder->build( $extApi, $tabs, $extApi->extArgsToArray( $extArgs ) );
	}
}
