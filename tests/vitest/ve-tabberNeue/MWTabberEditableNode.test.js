const DIR = '../../../modules/ve-tabberNeue/';

describe( 've.dm.MWTabberEditableNode', () => {
	let Tabber;

	const open = ( type, attributes ) => Object.assign( { type }, attributes && { attributes } );
	const close = ( type ) => ( { type: '/' + type } );
	const text = ( string ) => [ open( 'paragraph' ), ...string, close( 'paragraph' ) ];
	const tab = ( label, content, attributes = {} ) => [
		open( 'mwTabberTab', { label, ...attributes } ), ...content, close( 'mwTabberTab' )
	];
	const subtabs = ( ...tabs ) => [ open( 'mwTabberSubtabs', { mw: { name: 'tabber', attrs: {}, body: {} } } ), ...tabs.flat(), close( 'mwTabberSubtabs' ) ];
	const tabber = ( mw, ...tabs ) => [
		open( 'mwTabberEditable', { mw } ), ...tabs.flat(), close( 'mwTabberEditable' )
	];
	const locked = [ open( 'mwTabberLocked' ), close( 'mwTabberLocked' ) ];

	// Does what VisualEditor's converter does for the nodes in these tests
	function createConverter( isForPreview = false, isFromClipboard = false ) {
		const converter = {
			isForPreview: () => isForPreview,
			isFromClipboard: () => isFromClipboard,
			getDataFromDomClean: ( panel, wrapper ) => [ wrapper, close( 'mwTabberTab' ) ],
			getStore: () => ( { value: () => [], hash: () => 'h' } ),
			getDomSubtreeFromData( data, parent ) {
				const subtabsStart = data.findIndex( ( { type } ) => type === 'mwTabberSubtabs' );
				const own = subtabsStart < 0 ? data : data.slice( 0, subtabsStart );
				parent.append( ...own.filter( ( item ) => typeof item === 'string' ) );
				parent.normalize();
				if ( subtabsStart >= 0 ) {
					parent.append( ...ve.dm.MWTabberSubtabsNode.static.toDomElements(
						data.slice( subtabsStart ), document, converter
					) );
				}
				data.filter( ( { type } ) => type === 'mwTabber' )
					.forEach( () => parent.append( document.createElement( 'hr' ) ) );
			}
		};
		return converter;
	}

	const toDom = ( data, isForPreview ) => Tabber.static.toDomElements(
		data, document, createConverter( isForPreview )
	)[ 0 ];

	beforeAll( async () => {
		const Base = function () {};
		Base.static = {};
		vi.stubGlobal( 'OO', {
			inheritClass( child, parent ) {
				child.super = parent;
				child.static = Object.create( parent.static );
				child.prototype = Object.create( parent.prototype );
			},
			mixinClass: () => {}
		} );
		vi.stubGlobal( 've', {
			copy: ( value ) => JSON.parse( JSON.stringify( value ) ),
			msg: ( key, number ) => `Tab ${ number }`,
			safeDecodeURIComponent: decodeURIComponent,
			getNodeHtml: ( node ) => node.textContent,
			dm: {
				BranchNode: Base,
				FocusableNode: Base,
				Converter: { static: { renderHtmlAttributeList: () => {} } },
				modelRegistry: { register: () => {} }
			}
		} );
		await import( DIR + 've.dm.MWTabberEditableNode.js' );
		Tabber = ve.dm.MWTabberEditableNode;
	} );

	afterAll( () => {
		vi.unstubAllGlobals();
	} );

	it( 'gives the dialog all tabs, and gets the same data back', () => {
		const data = tabber( {},
			tab( 'A', [ ...text( 'a' ), ...subtabs(
				tab( 'S', [ ...text( 's' ), ...subtabs( tab( 'T', text( 't' ) ) ) ] ), tab( 'U', text( 'u' ) )
			) ] ),
			tab( 'B', text( 'b' ) )
		);
		const tabs = Tabber.static.getTabs( data );

		expect( tabs.map( ( { level, element } ) => level + element.attributes.label ) )
			.toEqual( [ '0A', '1S', '2T', '1U', '0B' ] );
		expect( Tabber.static.getDataFromTabs( tabs ) ).toEqual( data.slice( 1, -1 ) );
	} );

	it( 'puts a paragraph in a tab without content', () => {
		const element = tab( 'A', [] )[ 0 ];
		const data = Tabber.static.getDataFromTabs( [ { level: 0, element, content: [] } ] );
		expect( data.map( ( { type } ) => type ) )
			.toEqual( [ 'mwTabberTab', 'paragraph', '/paragraph', '/mwTabberTab' ] );
	} );

	it( 'writes tabbers that were pasted into a tab as its subtabs, after its content', () => {
		const pasted = tabber( {}, tab( 'P', text( 'p' ) ) );
		const element = toDom( tabber( {}, tab( 'A', [
			...pasted, ...text( 'after' ), ...subtabs( tab( 'S', text( 's' ) ) )
		] ) ) );

		expect( element.querySelectorAll( '[typeof="mw:Extension/tabber"]' ) ).toHaveLength( 0 );
		const panel = element.querySelector( '.tabber__panel' );
		expect( panel.firstChild.textContent ).toBe( 'after' );
		expect( panel.querySelectorAll( '[data-mw-tabber-subtabs]' ) ).toHaveLength( 1 );
		expect( Array.from( panel.querySelectorAll( '.tabber__tab' ), ( label ) => label.textContent ) )
			.toEqual( [ 'P', 'S' ] );
	} );

	it( 'writes subtabs that were pasted outside of a tab as a tabber', () => {
		const element = ve.dm.MWTabberSubtabsNode.static.toDomElements(
			subtabs( tab( 'S', text( 's' ) ) ), document, createConverter()
		)[ 0 ];
		expect( element.getAttribute( 'typeof' ) ).toBe( 'mw:Extension/tabber' );
		expect( element.hasAttribute( 'data-mw-tabber-subtabs' ) ).toBe( false );
		expect( JSON.parse( element.getAttribute( 'data-mw' ) ) )
			.toEqual( { name: 'tabber', attrs: {}, body: {} } );
	} );

	it( 'reads pasted HTML with a panel that has no label', () => {
		const element = document.createElement( 'div' );
		element.innerHTML = '<div class="tabber__header"><nav class="tabber__tabs">' +
			'<a class="tabber__tab"> A </a></nav></div><div class="tabber__section">' +
			'<div class="tabber__panel" id="a"></div><div class="tabber__panel"></div></div>';
		const data = Tabber.static.toDataElement( [ element ], createConverter() );
		expect( data.filter( ( { type } ) => type === 'mwTabberTab' ).map( ( { attributes } ) => attributes ) )
			.toEqual( [ { label: 'A', labelHtml: null, id: 'a', isLocked: false, isDefault: false } ] );
	} );

	it( 'sends the old source only for a tabber that was on the page', () => {
		const mw = { name: 'tabber', attrs: { default: '2' }, body: { extsrc: 'A=a' } };
		const data = tabber( mw, tab( 'A', text( 'a' ) ) );
		expect( JSON.parse( toDom( data ).getAttribute( 'data-mw' ) ) ).toEqual( { ...mw, body: {} } );

		data[ 0 ].originalDomElementsHash = 'h1';
		expect( JSON.parse( toDom( data ).getAttribute( 'data-mw' ) ) ).toEqual( mw );
	} );

	it.each( [
		[ 'kept', locked, 'x', true ],
		[ 'replaced', text( 'new' ), '', false ],
		[ 'extended', [ ...locked, ...text( 'new' ) ], '', false ]
	] )( 'identifies a locked tab only if its content was %s', ( name, content, id, isLocked ) => {
		const panel = toDom( tabber( {}, tab( 'A', content, { id: 'x', isLocked: true } ) ) )
			.querySelector( '.tabber__panel' );
		expect( panel.id ).toBe( id );
		expect( panel.hasAttribute( 'data-mw-tabber-locked' ) ).toBe( isLocked );
	} );

	it( 'takes a pasted tabber as it is shown, without what belongs to another page', () => {
		const element = document.createElement( 'div' );
		element.setAttribute( 'data-mw', '{"name":"tabber","attrs":{"class":"c"},"body":{"extsrc":"old"}}' );
		element.innerHTML = '<div class="tabber__header"><nav class="tabber__tabs">' +
			'<a class="tabber__tab">A</a></nav></div><div class="tabber__section">' +
			'<div class="tabber__panel" id="a" data-mw-tabber-locked=""></div></div>';
		const read = ( isFromClipboard ) => Tabber.static.toDataElement(
			[ element ], createConverter( false, isFromClipboard )
		);

		const [ copy, copiedTab ] = read( true );
		expect( copy.attributes.mw ).toEqual( { name: 'tabber', attrs: { class: 'c' }, body: {} } );
		expect( copiedTab.attributes ).toMatchObject( { id: null, isLocked: false } );

		const [ original, originalTab ] = read( false );
		expect( original.attributes.mw.body ).toEqual( { extsrc: 'old' } );
		expect( originalTab.attributes ).toMatchObject( { id: 'a', isLocked: true } );
	} );

	it.each( [
		[ 'text', '<i>A</i> b', 'A b' ],
		[ 'alternative text', '<img alt="Star" resource="./File:X.png">', 'Star' ],
		[ 'file name', '<img resource="./File:Star_%C3%A9.png">', 'Star é.png' ],
		[ 'number', '<span></span>', 'Tab 1' ]
	] )( 'shows the %s of a label', ( name, html, label ) => {
		const element = document.createElement( 'div' );
		element.innerHTML = '<div class="tabber__header"><nav class="tabber__tabs">' +
			`<a class="tabber__tab">${ html }</a></nav></div>` +
			'<div class="tabber__section"><div class="tabber__panel"></div></div>';
		const { attributes } = Tabber.static.toDataElement( [ element ], createConverter() )[ 1 ];
		expect( attributes ).toMatchObject( { label, labelHtml: html } );
	} );

	it( 'writes a tabber that is only wikitext after the one that it was pasted into', () => {
		const wikitextTabber = [ open( 'mwTabber' ), close( 'mwTabber' ) ];
		const data = tabber( {}, tab( 'A', [ ...text( 'a' ), ...subtabs( tab( 'S', wikitextTabber ) ) ] ) );
		const [ element, ...following ] = Tabber.static
			.toDomElements( data, document, createConverter() );
		expect( element.querySelectorAll( 'hr' ) ).toHaveLength( 0 );
		expect( following.map( ( { tagName } ) => tagName ) ).toEqual( [ 'HR' ] );
	} );

	it( 'writes labels as text, except for the HTML that came from the server', () => {
		const labels = toDom( tabber( {},
			tab( '<i>A</i>', [], { labelHtml: null } ), tab( 'B', [], { labelHtml: '<i>B</i>' } )
		) ).querySelectorAll( '.tabber__tab' );
		expect( labels[ 0 ].innerHTML ).toBe( '&lt;i&gt;A&lt;/i&gt;' );
		expect( labels[ 1 ].innerHTML ).toBe( '<i>B</i>' );
	} );

	it( 'shows all tabs with their changes in the visual diff', () => {
		const data = tabber( {}, tab( '<b>A', text( 'a' ) ), tab( 'B', text( 'b' ) ) );
		data.find( ( { attributes } ) => attributes && attributes.label === 'B' ).internal = {
			diff: { 'data-diff-action': 'insert' }
		};
		const element = toDom( data, true );
		expect( Array.from( element.children, ( child ) => child.textContent ) )
			.toEqual( [ '<b>Aa', 'Bb' ] );
		expect( element.children[ 1 ].getAttribute( 'data-diff-action' ) ).toBe( 'insert' );
	} );
} );

describe( 've.ui.MWTabberTabsDialog', () => {
	let Dialog;

	beforeAll( async () => {
		vi.stubGlobal( 'OO', {
			inheritClass( child, parent ) {
				child.super = parent;
				child.static = {};
			}
		} );
		vi.stubGlobal( 've', {
			copy: ( value ) => JSON.parse( JSON.stringify( value ) ),
			ui: { MWTabberDialog: function () {}, windowFactory: { register: () => {} } },
			dm: {}
		} );
		await import( DIR + 've.ui.MWTabberTabsDialog.js' );
		Dialog = ve.ui.MWTabberTabsDialog;
	} );

	afterAll( () => {
		vi.unstubAllGlobals();
	} );

	it( 'changes only what was edited in the dialog', () => {
		const panel = ( level, attributes, value ) => ( {
			level,
			labelInput: { getValue: () => value },
			tab: { level: 0, element: { type: 'mwTabberTab', attributes }, content: [ 'x' ] }
		} );
		const tabs = Dialog.prototype.getChangedTabs.call( { tabPanels: [
			panel( 0, { label: 'A', labelHtml: '<i>A</i>', id: 'a', isDefault: true }, 'A' ),
			panel( 1, { label: 'B', labelHtml: '<i>B</i>', id: 'b' }, ' New ' ),
			panel( 0, { label: 'C', labelHtml: null, id: 'c' }, 'C' )
		] }, { default: '2' } );

		expect( tabs.map( ( { level, element } ) => ( { level, ...element.attributes } ) ) )
			.toEqual( [
				{ level: 0, label: 'A', labelHtml: '<i>A</i>', id: 'a', isDefault: false },
				{ level: 1, label: 'New', labelHtml: null, id: 'b', isDefault: false },
				{ level: 0, label: 'C', labelHtml: null, id: 'c', isDefault: true }
			] );
		expect( tabs.every( ( { content } ) => content[ 0 ] === 'x' ) ).toBe( true );
	} );
} );
