<?php
declare( strict_types=1 );

namespace MediaWiki\Extension\TabberNeue\DataModel;

/**
 * Where a part of a <tabber>'s source is, as byte offsets into it. A part is
 * everything between two markers.
 *
 * Parts that make no tab, because they have no label, are segments too. Writing
 * the tabber back has to keep them.
 */
class TabSourceSegment {

	/**
	 * @param int $start After the marker
	 * @param int $end
	 * @param ?string $label Null if the segment makes no tab
	 * @param int $labelStart The label and the content are without the spaces around them
	 * @param int $labelEnd
	 * @param int $bodyStart After the "="
	 * @param int $bodyEnd Where the first subtab starts, or the end
	 * @param int $contentStart
	 * @param int $contentEnd
	 * @param TabSourceSegment[] $subtabs
	 */
	public function __construct(
		public readonly int $start,
		public readonly int $end,
		public readonly ?string $label = null,
		public readonly int $labelStart = 0,
		public readonly int $labelEnd = 0,
		public readonly int $bodyStart = 0,
		public readonly int $bodyEnd = 0,
		public readonly int $contentStart = 0,
		public readonly int $contentEnd = 0,
		public readonly array $subtabs = []
	) {
	}

	/**
	 * Whether there is a "=". Without one, all of it is text that makes no tab.
	 */
	public function hasBody(): bool {
		return $this->bodyStart > 0;
	}

	public function getBody( string $source ): string {
		return substr( $source, $this->bodyStart, $this->bodyEnd - $this->bodyStart );
	}

	public function getContent( string $source ): string {
		return substr( $source, $this->contentStart, $this->contentEnd - $this->contentStart );
	}
}
