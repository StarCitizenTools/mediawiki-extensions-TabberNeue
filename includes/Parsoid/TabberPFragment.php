<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\Parsoid;

use MediaWiki\MediaWikiServices;
use Wikimedia\JsonCodec\Hint;
use Wikimedia\Parsoid\DOM\DocumentFragment;
use Wikimedia\Parsoid\Ext\ParsoidExtensionAPI;
use Wikimedia\Parsoid\Fragments\PFragment;

/**
 * A tabber from mw.ext.tabber.render, which Parsoid renders as part of the page.
 * It holds the tabs as Lua gave them, so they are never written out as
 * <tabber> wikitext and split up again.
 */
class TabberPFragment extends PFragment {

	public const TYPE_HINT = 'tabberneue';

	/**
	 * @param list<array{label:string|PFragment,content:string|PFragment}> $tabs
	 * @param array<string,string> $args The tabber's attributes
	 */
	public function __construct(
		private readonly array $tabs,
		private readonly array $args
	) {
		parent::__construct( null );
	}

	/** @inheritDoc */
	public function asDom( ParsoidExtensionAPI $extApi, bool $release = false ): DocumentFragment {
		/** @var TabberDomBuilder $builder */
		$builder = MediaWikiServices::getInstance()->getService( 'TabberNeue.TabberDomBuilder' );
		return $builder->build( $extApi, $this->tabs, $this->args );
	}

	/** @inheritDoc */
	public function toJsonArray(): array {
		return [
			self::TYPE_HINT => [ 'tabs' => $this->tabs, 'args' => $this->args ],
		] + parent::toJsonArray();
	}

	/** @inheritDoc */
	public static function newFromJsonArray( array $json ): self {
		return new self( $json[self::TYPE_HINT]['tabs'], $json[self::TYPE_HINT]['args'] );
	}

	/** @inheritDoc */
	public static function jsonClassHintFor( string $keyName ): string|Hint|null {
		if ( $keyName === self::TYPE_HINT ) {
			return null;
		}
		return parent::jsonClassHintFor( $keyName );
	}
}
