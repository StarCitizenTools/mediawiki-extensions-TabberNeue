/**
 * VisualEditor DataModel MWTabberEditableNode class.
 *
 * A tabber whose tabs are edited on the page. Only for tabbers that the server
 * marked, because it can write their tabs back. All others, like those with
 * subtabs inside other markup, are a ve.dm.MWTabberNode.
 *
 * In a tab, it is the subtabs of that tab, wherever it was before.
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

ve.dm.MWTabberEditableNode.static.defaultAttributes = { mw: { name: 'tabber', attrs: {}, body: {} } };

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
	const element = ve.dm.nodeFactory.getDataElement( this.name );
	// Subtabs have none
	if ( tabber.hasAttribute( 'data-mw' ) ) {
		element.attributes.mw = JSON.parse( tabber.getAttribute( 'data-mw' ) );
	}
	// The source and the IDs of a pasted tabber are those of the page it is from,
	// and may be older than its tabs. Without them, the server takes what is shown.
	const isPasted = converter.isFromClipboard();
	if ( isPasted ) {
		element.attributes.mw.body = {};
	}
	const data = [ element ];

	panels.forEach( ( panel, index ) => {
		const label = labels[ index ];
		if ( !label ) {
			// Pasted HTML can be incomplete
			return;
		}
		const id = !isPasted && panel.id || null;
		const isLocked = !isPasted && panel.hasAttribute( 'data-mw-tabber-locked' );
		const tab = {
			type: 'mwTabberTab',
			attributes: {
				label: this.getLabelText( label ) ||
					ve.msg( 'tabberneue-visualeditor-mwtabberdialog-tab', index + 1 ),
				// See $wgTabberNeueParseTabName. Kept until the label is changed.
				labelHtml: label.firstElementChild ? label.innerHTML : null,
				id: isLocked ? null : id,
				isDefault: panel.classList.contains( 'tabber__panel--default' )
			}
		};

		// Not a part of the content, and not locked with it
		const subtabs = panel.querySelector( ':scope > [data-mw-tabber-subtabs]' );
		const afterSubtabs = subtabs && subtabs.nextSibling;
		if ( subtabs ) {
			subtabs.remove();
		}
		let tabData;
		if ( isLocked ) {
			const nodes = Array.from( panel.childNodes );
			const hash = converter.getStore().hash( nodes, nodes.map( ve.getNodeHtml ).join( '' ) );
			tabData = [
				tab,
				{ type: 'mwTabberLocked', attributes: { id }, originalDomElementsHash: hash },
				{ type: '/mwTabberLocked' },
				{ type: '/mwTabberTab' }
			];
		} else {
			tabData = converter.getDataFromDomClean( panel, tab );
		}
		if ( subtabs ) {
			panel.insertBefore( subtabs, afterSubtabs );
			const closing = tabData.pop();
			ve.batchPush( tabData, this.toDataElement( [ subtabs ], converter ) );
			tabData.push( closing );
		}
		ve.batchPush( data, tabData );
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
	const { rest, cut } = this.cutNodes( data, 'mwTabber' );
	const following = doc.createElement( 'div' );
	if ( cut.length ) {
		converter.getDomSubtreeFromData( [].concat( ...cut ), following );
	}

	const tabber = this.createTabber( rest, doc, converter );
	const { attributes, originalDomElementsHash } = data[ 0 ];
	const mw = ve.copy( attributes.mw );
	// The server compares the `extsrc` of a tabber with the page. For one that was
	// not there before, it would use `extsrc` instead of the tabs.
	if ( originalDomElementsHash === undefined ) {
		mw.body = {};
	}
	tabber.setAttribute( 'typeof', 'mw:Extension/tabber' );
	tabber.setAttribute( 'data-mw-tabber-editable', '' );
	tabber.setAttribute( 'data-mw', JSON.stringify( mw ) );
	if ( mw.body && mw.body.extsrc !== undefined ) {
		// Like the ID, by which the server finds the source
		ve.dm.Converter.static.renderHtmlAttributeList(
			converter.getStore().value( originalDomElementsHash ), [ tabber ]
		);
	}

	return [ tabber, ...following.childNodes ];
};

/**
 * @private
 * @param {Array} data Linear data of a tabber or of subtabs
 * @param {HTMLDocument} doc
 * @param {ve.dm.Converter} converter
 * @return {HTMLElement}
 */
ve.dm.MWTabberEditableNode.static.createTabber = function ( data, doc, converter ) {
	const append = ( parent, tag, className ) => {
		const element = doc.createElement( tag );
		element.className = className;
		parent.appendChild( element );
		return element;
	};
	const tabber = doc.createElement( 'div' );
	tabber.className = 'tabber';
	const labels = append( append( tabber, 'header', 'tabber__header' ), 'nav', 'tabber__tabs' );
	const panels = append( tabber, 'div', 'tabber__section' );

	this.getChildren( data ).forEach( ( tab ) => {
		const { label, labelHtml } = tab[ 0 ].attributes;
		const { content, subtabs } = this.splitTab( tab );
		const labelElement = append( labels, 'a', 'tabber__tab' );
		if ( labelHtml ) {
			// `doc` is not shown, so nothing in it runs
			labelElement.innerHTML = labelHtml;
		} else {
			labelElement.textContent = label;
		}
		const panel = append( panels, 'div', 'tabber__panel' );
		const id = this.getSourceId( tab[ 0 ], content );
		if ( id ) {
			panel.id = id;
		}
		if ( this.isLocked( content ) ) {
			panel.setAttribute( 'data-mw-tabber-locked', '' );
		}
		converter.getDomSubtreeFromData( content, panel );
		if ( subtabs.length ) {
			const element = this.createTabber( subtabs, doc, converter );
			element.setAttribute( 'data-mw-tabber-subtabs', '' );
			panel.appendChild( element );
		}
	} );

	return tabber;
};

/**
 * @private
 * @param {Array} content Linear data of the content of a tab
 * @return {boolean} Whether it is what the server does not accept any edits to
 */
ve.dm.MWTabberEditableNode.static.isLocked = ( content ) => content.length === 2 &&
	content[ 0 ].type === 'mwTabberLocked';

/**
 * @param {Object} element Linear model element of a tab
 * @param {Array} content Linear data of its content
 * @return {string|null} ID by which the server finds the source of the tab. Locked
 *  content has its own, so a tab where it was replaced is a new one.
 */
ve.dm.MWTabberEditableNode.static.getSourceId = function ( element, content ) {
	return ( this.isLocked( content ) ? content[ 0 ] : element ).attributes.id || null;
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
		mw.libs.ve.normalizeParsoidResourceName( media.getAttribute( 'resource' ) ).replace( /^[^:]*:/, '' );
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
 * @private
 * @param {Array} data Linear data
 * @param {string} type Type of node
 * @return {Object} The `rest` of the data without these nodes, and a list with the
 *  data of each node that was `cut` out
 */
ve.dm.MWTabberEditableNode.static.cutNodes = function ( data, type ) {
	const rest = [];
	const cut = [];

	for ( let index = 0; index < data.length; index++ ) {
		if ( data[ index ].type !== type ) {
			rest.push( data[ index ] );
			continue;
		}
		const start = index;
		for ( let depth = 1; depth > 0; ) {
			const { type: inner } = data[ ++index ];
			if ( inner ) {
				depth += inner.startsWith( '/' ) ? -1 : 1;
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
 * @return {Object} The `content`, and the `subtabs` as linear data of one tabber,
 *  which is empty if there are none
 */
ve.dm.MWTabberEditableNode.static.splitTab = function ( tab ) {
	const { rest, cut } = this.cutNodes( tab.slice( 1, -1 ), this.name );
	const tabs = [].concat( ...cut.map( ( node ) => this.getChildren( node ) ) );

	return {
		content: rest,
		subtabs: tabs.length ?
			[ cut[ 0 ][ 0 ], ...[].concat( ...tabs ), { type: '/' + this.name } ] :
			[]
	};
};

/**
 * Get all tabs as a list, each followed by its subtabs, like the dialog has them.
 *
 * @param {Array} data Linear data of a tabber
 * @param {number} [level=0]
 * @return {Object[]} Each with its `level`, the `element` that opens the tab, the
 *  `content` without subtabs, and the `subtabs` element if it has any
 */
ve.dm.MWTabberEditableNode.static.getTabs = function ( data, level = 0 ) {
	return [].concat( ...this.getChildren( data ).map( ( tab ) => {
		const { content, subtabs } = this.splitTab( tab );
		return [
			{ level, element: tab[ 0 ], content, subtabs: subtabs[ 0 ] },
			...this.getTabs( subtabs, level + 1 )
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
			ve.batchPush( data, content );
		} else {
			// Something to put the cursor in. It is not saved as long as it is empty.
			data.push( { type: 'paragraph', internal: { generated: 'empty' } }, { type: '/paragraph' } );
		}
		if ( end > index + 1 ) {
			data.push( subtabs || ve.dm.nodeFactory.getDataElement( this.name ) );
			ve.batchPush( data, this.getDataFromTabs( tabs.slice( index + 1, end ) ) );
			data.push( { type: '/' + this.name } );
		}
		data.push( { type: '/mwTabberTab' } );
		index = end;
	}

	return data;
};

/**
 * Change a tabber to new data. Tabs whose content stays in place only get new
 * attributes, because VisualEditor is slow at replacing a lot of content.
 *
 * @param {ve.dm.Document} doc
 * @param {ve.Range} range Outer range of the tabber
 * @param {Array} newData Made from the tabber's data, with the same content items
 * @return {ve.dm.Transaction}
 */
ve.dm.MWTabberEditableNode.static.newChangeTransaction = function ( doc, range, newData ) {
	const data = doc.getData( range );
	const oldTabs = this.getChildren( data );
	const newTabs = this.getChildren( newData );
	const isOwn = ( type ) => type === 'mwTabberTab' || type === this.name;
	const hasSameContent = ( oldTab, newTab ) => !!oldTab && !!newTab && oldTab.length === newTab.length &&
		oldTab.every( ( item, index ) => item === newTab[ index ] || !!item.type &&
			item.type === newTab[ index ].type && ( item.type.startsWith( '/' ) || isOwn( item.type ) )
		);
	const builder = new ve.dm.TransactionBuilder();
	const changeAttributes = ( oldItems, newItems ) => oldItems.forEach( ( item, index ) => {
		if ( isOwn( item.type ) && !ve.compare( item.attributes, newItems[ index ].attributes ) ) {
			builder.pushAttributeChanges( newItems[ index ].attributes, item.attributes );
		}
		builder.pushRetain( 1 );
	} );

	let start = 0;
	while ( hasSameContent( oldTabs[ start ], newTabs[ start ] ) ) {
		start++;
	}
	let end = 0;
	while (
		end < Math.min( oldTabs.length, newTabs.length ) - start &&
		hasSameContent( oldTabs[ oldTabs.length - 1 - end ], newTabs[ newTabs.length - 1 - end ] )
	) {
		end++;
	}
	const before = [].concat( ...oldTabs.slice( 0, start ) );
	const removed = [].concat( ...oldTabs.slice( start, oldTabs.length - end ) );

	builder.pushRetain( range.start );
	changeAttributes( [ data[ 0 ], ...before ], [ newData[ 0 ], ...[].concat( ...newTabs.slice( 0, start ) ) ] );
	builder.pushReplacement(
		doc, range.start + 1 + before.length, removed.length,
		[].concat( ...newTabs.slice( start, newTabs.length - end ) )
	);
	changeAttributes(
		[].concat( ...oldTabs.slice( oldTabs.length - end ) ),
		[].concat( ...newTabs.slice( newTabs.length - end ) )
	);
	builder.pushRetain( doc.data.getLength() - range.end + 1 );
	return builder.getTransaction();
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

// Nothing comes after the subtabs in a tab
ve.dm.MWTabberEditableNode.prototype.canHaveSlugAfter = function () {
	return !( this.getParent() instanceof ve.dm.MWTabberTabNode ) &&
		ve.dm.MWTabberEditableNode.super.prototype.canHaveSlugAfter.call( this );
};

/* Registration */

ve.dm.modelRegistry.register( ve.dm.MWTabberEditableNode );
