/**
 * VisualEditor DataModel MWTabberEditableNode class.
 *
 * A tabber whose tabs are edited on the page. Only for tabbers that the server
 * marked, because it can write their tabs back. All others, like those with
 * subtabs inside other markup, are a ve.dm.MWTabberNode.
 *
 * @class
 * @extends ve.dm.BranchNode
 * @mixes ve.dm.FocusableNode
 *
 * @constructor
 */
ve.dm.MWTabberEditableNode = function VeDmMWTabberEditableNode() {
	// Parent constructor
	ve.dm.MWTabberEditableNode.super.apply( this, arguments );

	// Mixin constructor
	ve.dm.FocusableNode.call( this );
};

/* Inheritance */

OO.inheritClass( ve.dm.MWTabberEditableNode, ve.dm.BranchNode );

OO.mixinClass( ve.dm.MWTabberEditableNode, ve.dm.FocusableNode );

/* Static members */

ve.dm.MWTabberEditableNode.static.name = 'mwTabberEditable';

ve.dm.MWTabberEditableNode.static.matchRdfaTypes = [ 'mw:Extension/tabber' ];

ve.dm.MWTabberEditableNode.static.matchTagNames = [ 'div' ];

// The attributes are explained in TabberDom.php
ve.dm.MWTabberEditableNode.static.matchFunction = ( element ) => element.hasAttribute( 'data-mw-tabber-editable' );

ve.dm.MWTabberEditableNode.static.childNodeTypes = [ 'mwTabberTab' ];

// The HTML has the label and the content of a tab in different places
ve.dm.MWTabberEditableNode.static.handlesOwnChildren = true;

// Would also give a tab the ID of the one that was in its place before
ve.dm.MWTabberEditableNode.static.preserveHtmlAttributes = false;

/* Static methods */

/**
 * @inheritdoc
 */
ve.dm.MWTabberEditableNode.static.toDataElement = function ( domElements, converter ) {
	const tabber = domElements[ 0 ];
	const labels = tabber.querySelectorAll( ':scope > .tabber__header > .tabber__tabs > .tabber__tab' );
	const panels = tabber.querySelectorAll( ':scope > .tabber__section > .tabber__panel' );
	const data = [ { type: this.name, attributes: this.getAttributesFromDom( tabber ) } ];
	// The source and the IDs of a pasted tabber are those of the page it is from,
	// and may be older than its tabs. Without them, the server takes what is shown.
	const isPasted = converter.isFromClipboard();
	if ( isPasted ) {
		data[ 0 ].attributes.mw.body = {};
	}

	panels.forEach( ( panel, index ) => {
		const label = labels[ index ];
		if ( !label ) {
			// Pasted HTML can be incomplete
			return;
		}
		const tab = {
			type: 'mwTabberTab',
			attributes: {
				label: this.getLabelText( label ) ||
					ve.msg( 'tabberneue-visualeditor-mwtabberdialog-tab', index + 1 ),
				// See $wgTabberNeueParseTabName. Kept until the label is changed.
				labelHtml: label.firstElementChild ? label.innerHTML : null,
				id: !isPasted && panel.id || null,
				isLocked: !isPasted && panel.hasAttribute( 'data-mw-tabber-locked' ),
				isDefault: panel.classList.contains( 'tabber__panel--default' )
			}
		};
		if ( !tab.attributes.isLocked ) {
			data.push( ...converter.getDataFromDomClean( panel, tab ) );
			return;
		}
		const nodes = Array.from( panel.childNodes );
		const subtabs = nodes.filter( ve.dm.MWTabberSubtabsNode.static.matchesNode );
		const locked = nodes.filter( ( node ) => !subtabs.includes( node ) );
		const hash = converter.getStore().hash( locked, locked.map( ve.getNodeHtml ).join( '' ) );
		data.push( tab, { type: 'mwTabberLocked', originalDomElementsHash: hash }, { type: '/mwTabberLocked' } );
		subtabs.forEach( ( element ) => {
			data.push( ...ve.dm.MWTabberSubtabsNode.static.toDataElement( [ element ], converter ) );
		} );
		data.push( { type: '/mwTabberTab' } );
	} );
	data.push( { type: '/' + this.name } );

	return data;
};

/**
 * @inheritdoc
 */
ve.dm.MWTabberEditableNode.static.toDomElements = function ( data, doc, converter ) {
	if ( converter.isForPreview() ) {
		return [ this.toPreview( data, doc, converter ) ];
	}

	// The server refuses tabbers in tabs. These cannot become subtabs, so they
	// follow the tabber. See also ve.ce.MWTabberNode.
	const { rest, cut } = this.cutNodes( data, [ 'mwTabber' ] );
	const following = doc.createElement( 'div' );
	if ( cut.length ) {
		converter.getDomSubtreeFromData( [].concat( ...cut ), following );
	}

	const append = ( parent, tag, className ) => {
		const element = doc.createElement( tag );
		element.className = className;
		parent.appendChild( element );
		return element;
	};
	const tabber = doc.createElement( 'div' );
	tabber.className = 'tabber';
	this.setAttributesInDom( tabber, data[ 0 ], converter );
	const labels = append( append( tabber, 'header', 'tabber__header' ), 'nav', 'tabber__tabs' );
	const panels = append( tabber, 'div', 'tabber__section' );

	this.getChildren( rest ).forEach( ( tab ) => {
		const { label, labelHtml, id, isLocked } = tab[ 0 ].attributes;
		const { content, subtabs, tabs } = this.splitTab( tab );
		const hasLockedContent = content.length === 2 && content[ 0 ].type === 'mwTabberLocked';
		const labelElement = append( labels, 'a', 'tabber__tab' );
		if ( labelHtml ) {
			// `doc` is not shown, so nothing in it runs
			labelElement.innerHTML = labelHtml;
		} else {
			labelElement.textContent = label;
		}
		const panel = append( panels, 'div', 'tabber__panel' );
		// The server finds the source of the tab by its ID. It refuses any edit to
		// locked content, so if that was replaced, the tab is a new one.
		if ( id && ( !isLocked || hasLockedContent ) ) {
			panel.id = id;
		}
		if ( isLocked && hasLockedContent ) {
			panel.setAttribute( 'data-mw-tabber-locked', '' );
		}
		converter.getDomSubtreeFromData( content, panel );
		if ( tabs.length ) {
			const element = Object.assign( {}, subtabs, { attributes: { isInTab: true } } );
			converter.getDomSubtreeFromData(
				[ element, ...[].concat( ...tabs ), { type: '/' + subtabs.type } ], panel
			);
		}
	} );

	return [ tabber, ...following.childNodes ];
};

/**
 * For the visual diff. Shows all tabs, because any of them can have a change.
 *
 * @protected
 * @param {Array} data
 * @param {HTMLDocument} doc
 * @param {ve.dm.Converter} converter
 * @return {HTMLElement}
 */
ve.dm.MWTabberEditableNode.static.toPreview = function ( data, doc, converter ) {
	const tabber = doc.createElement( 'div' );
	tabber.className = 've-dm-mwTabberEditableNode-preview';

	this.getChildren( data ).forEach( ( tab ) => {
		const { attributes, internal } = tab[ 0 ];
		const element = doc.createElement( 'div' );
		const label = doc.createElement( 'div' );
		label.className = 've-dm-mwTabberEditableNode-preview-label';
		label.textContent = attributes.label;
		element.appendChild( label );
		// Only the converter's own elements get these from it
		Object.entries( internal && internal.diff || {} ).forEach( ( [ name, value ] ) => {
			element.setAttribute( name, value );
		} );
		converter.getDomSubtreeFromData( tab.slice( 1, -1 ), element );
		tabber.appendChild( element );
	} );

	return tabber;
};

/**
 * @protected
 * @param {HTMLElement} tabber
 * @return {Object}
 */
ve.dm.MWTabberEditableNode.static.getAttributesFromDom = function ( tabber ) {
	return { mw: JSON.parse( tabber.getAttribute( 'data-mw' ) || '{}' ) };
};

/**
 * @return {Object} The `mw` attribute of a tabber that is not on the page yet
 */
ve.dm.MWTabberEditableNode.static.getNewMw = () => ( { name: 'tabber', attrs: {}, body: {} } );

/**
 * @protected
 * @param {HTMLElement} label
 * @return {string} What to show for a label: for one that is only an image, its name
 */
ve.dm.MWTabberEditableNode.static.getLabelText = function ( label ) {
	const text = label.textContent.trim();
	const media = !text && label.querySelector( 'img[alt]:not( [alt=""] ), [resource]' );
	if ( !media ) {
		return text;
	}
	return media.getAttribute( 'alt' ) ||
		ve.safeDecodeURIComponent( media.getAttribute( 'resource' ) )
			.replace( /^\.\/[^:]*:/, '' ).replace( /_/g, ' ' );
};

/**
 * @protected
 * @param {HTMLElement} tabber
 * @param {Object} element Linear model element
 * @param {ve.dm.Converter} converter
 */
ve.dm.MWTabberEditableNode.static.setAttributesInDom = function ( tabber, element, converter ) {
	const mw = ve.copy( element.attributes.mw );
	// The server compares the `extsrc` of a tabber with the page. For one that was
	// not there before, it would use `extsrc` instead of the tabs.
	if ( element.originalDomElementsHash === undefined ) {
		mw.body = {};
	}
	tabber.setAttribute( 'typeof', 'mw:Extension/tabber' );
	tabber.setAttribute( 'data-mw-tabber-editable', '' );
	tabber.setAttribute( 'data-mw', JSON.stringify( mw ) );
	if ( mw.body && mw.body.extsrc !== undefined ) {
		// Like the ID, by which the server finds the source
		ve.dm.Converter.static.renderHtmlAttributeList(
			converter.getStore().value( element.originalDomElementsHash ), [ tabber ]
		);
	}
};

/**
 * @param {Array} data Linear data of one node, with its opening and closing element
 * @return {Array[]} The same for each of its children
 */
ve.dm.MWTabberEditableNode.static.getChildren = function ( data ) {
	const children = [];
	let depth = 0;
	let start = 0;

	data.forEach( ( { type }, index ) => {
		if ( !type ) {
			return;
		}
		if ( type.startsWith( '/' ) ) {
			depth--;
			if ( depth === 1 ) {
				children.push( data.slice( start, index + 1 ) );
			}
		} else {
			if ( depth === 1 ) {
				start = index;
			}
			depth++;
		}
	} );

	return children;
};

/**
 * @protected
 * @param {Array} data Linear data
 * @param {string[]} types Types of nodes
 * @return {Object} The `rest` of the data without these nodes, and a list with the
 *  data of each node that was `cut` out
 */
ve.dm.MWTabberEditableNode.static.cutNodes = function ( data, types ) {
	const rest = [];
	const cut = [];

	for ( let index = 0; index < data.length; index++ ) {
		if ( !types.includes( data[ index ].type ) ) {
			rest.push( data[ index ] );
			continue;
		}
		const start = index;
		for ( let depth = 1; depth > 0; ) {
			const { type } = data[ ++index ];
			if ( type ) {
				depth += type.startsWith( '/' ) ? -1 : 1;
			}
		}
		cut.push( data.slice( start, index + 1 ) );
	}

	return { rest, cut };
};

/**
 * Separate the content of a tab from its subtabs.
 *
 * Wikitext has no tabbers in tabs, and a tab has its subtabs in one place, at its
 * end. So the tabs of whatever was pasted into the tab count as its subtabs too.
 *
 * @param {Array} tab Linear data of a tab
 * @return {Object} The `content`, the `subtabs` element, and a list of `tabs` in it
 */
ve.dm.MWTabberEditableNode.static.splitTab = function ( tab ) {
	const { rest, cut } = this.cutNodes( tab.slice( 1, -1 ), [ 'mwTabberSubtabs', 'mwTabberEditable' ] );
	const [ subtabs ] = cut.find( ( [ { type } ] ) => type === 'mwTabberSubtabs' ) ||
		[ { type: 'mwTabberSubtabs', attributes: { mw: this.getNewMw() } } ];

	return {
		content: rest,
		subtabs,
		tabs: [].concat( ...cut.map( ( node ) => this.getChildren( node ) ) )
	};
};

/**
 * Get all tabs as a list, each followed by its subtabs, like the dialog has them.
 *
 * @param {Array} data Linear data of a tabber
 * @param {number} [level=0]
 * @return {Object[]} Each with its `level`, the `element` that opens the tab, the
 *  `content` without subtabs, and the `subtabs` element for these
 */
ve.dm.MWTabberEditableNode.static.getTabs = function ( data, level = 0 ) {
	return [].concat( ...this.getChildren( data ).map( ( tab ) => {
		const { content, subtabs, tabs } = this.splitTab( tab );
		return [
			{ level, element: tab[ 0 ], content, subtabs },
			...this.getTabs( [ subtabs, ...[].concat( ...tabs ), { type: '/' + subtabs.type } ], level + 1 )
		];
	} ) );
};

/**
 * The reverse of getTabs(), without the elements of the tabber itself.
 *
 * @param {Object[]} tabs
 * @return {Array} Linear data
 */
ve.dm.MWTabberEditableNode.static.getDataFromTabs = function ( tabs ) {
	const data = [];

	for ( let index = 0; index < tabs.length; ) {
		const { level, element, content, subtabs } = tabs[ index ];
		let end = index + 1;
		while ( end < tabs.length && tabs[ end ].level > level ) {
			end++;
		}
		data.push( element );
		if ( content.length ) {
			data.push( ...content );
		} else {
			// Something to put the cursor in. It is not saved as long as it is empty.
			data.push( { type: 'paragraph', internal: { generated: 'empty' } }, { type: '/paragraph' } );
		}
		if ( end > index + 1 ) {
			data.push(
				subtabs || { type: 'mwTabberSubtabs', attributes: { mw: this.getNewMw() } },
				...this.getDataFromTabs( tabs.slice( index + 1, end ) ),
				{ type: '/mwTabberSubtabs' }
			);
		}
		data.push( { type: '/mwTabberTab' } );
		index = end;
	}

	return data;
};

/* Methods */

/**
 * @return {ve.dm.MWTabberEditableNode} The tabber that this is in, for subtabs
 */
ve.dm.MWTabberEditableNode.prototype.getMainTabber = function () {
	const parent = this.getParent();
	// findParent() starts with the node itself
	const outer = parent && parent.findParent( ve.dm.MWTabberEditableNode );
	return outer ? outer.getMainTabber() : this;
};

/**
 * VisualEditor subtabs, which are at the end of a tab. Pasted anywhere else, they
 * are saved as a tabber.
 *
 * @class
 * @extends ve.dm.MWTabberEditableNode
 *
 * @constructor
 */
ve.dm.MWTabberSubtabsNode = function VeDmMWTabberSubtabsNode() {
	// Parent constructor
	ve.dm.MWTabberSubtabsNode.super.apply( this, arguments );
};

/* Inheritance */

OO.inheritClass( ve.dm.MWTabberSubtabsNode, ve.dm.MWTabberEditableNode );

/* Static members */

ve.dm.MWTabberSubtabsNode.static.name = 'mwTabberSubtabs';

ve.dm.MWTabberSubtabsNode.static.matchRdfaTypes = null;

ve.dm.MWTabberSubtabsNode.static.matchesNode = ( node ) => node.nodeType === Node.ELEMENT_NODE &&
	node.hasAttribute( 'data-mw-tabber-subtabs' );

ve.dm.MWTabberSubtabsNode.static.matchFunction = ve.dm.MWTabberSubtabsNode.static.matchesNode;

/* Static methods */

/**
 * @inheritdoc
 */
ve.dm.MWTabberSubtabsNode.static.getAttributesFromDom = function () {
	return { mw: this.getNewMw() };
};

/**
 * @inheritdoc
 */
ve.dm.MWTabberSubtabsNode.static.setAttributesInDom = function ( tabber, element, converter ) {
	if ( element.attributes.isInTab ) {
		tabber.setAttribute( 'data-mw-tabber-subtabs', '' );
		return;
	}
	ve.dm.MWTabberEditableNode.static.setAttributesInDom.call( this, tabber, element, converter );
};

/* Methods */

// Nothing comes after the subtabs in a tab
ve.dm.MWTabberSubtabsNode.prototype.canHaveSlugAfter = function () {
	return !( this.getParent() instanceof ve.dm.MWTabberTabNode ) &&
		ve.dm.MWTabberSubtabsNode.super.prototype.canHaveSlugAfter.call( this );
};

/* Registration */

ve.dm.modelRegistry.register( ve.dm.MWTabberEditableNode );
ve.dm.modelRegistry.register( ve.dm.MWTabberSubtabsNode );
