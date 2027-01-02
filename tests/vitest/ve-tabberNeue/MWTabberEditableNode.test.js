const DIR = '../../../modules/ve-tabberNeue/';

describe( 've.dm.MWTabberEditableNode', () => {
	let Tabber;

	const open = ( type, attributes ) => Object.assign( { type }, attributes && { attributes } );
	const close = ( type ) => ( { type: '/' + type } );
	const text = ( string ) => [ open( 'paragraph' ), ...string, close( 'paragraph' ) ];
	const tab = ( label, content, attributes = {} ) => [
		open( 'mwTabberTab', { label, ...attributes } ), ...content, close( 'mwTabberTab' )
	];
	const NEW = { name: 'tabber', attrs: {}, body: {} };
	const tabber = ( mw, ...tabs ) => [
		open( 'mwTabberEditable', { mw } ), ...tabs.flat(), close( 'mwTabberEditable' )
	];
	const subtabs = ( ...tabs ) => tabber( NEW, ...tabs );
	const locked = [ open( 'mwTabberLocked', { id: 'x' } ), close( 'mwTabberLocked' ) ];

	// Does what VisualEditor's converter does for the nodes in these tests
	function createConverter( isForPreview = false, isFromClipboard = false ) {
		const converter = {
			isForPreview: () => isForPreview,
			isFromClipboard: () => isFromClipboard,
			getDataFromDomClean: ( panel, wrapper ) => [ wrapper, close( 'mwTabberTab' ) ],
			getStore: () => ( { value: () => [], hash: () => 'h' } ),
			getDomSubtreeFromData( data, parent ) {
				parent.append( ...data.filter( ( item ) => typeof item === 'string' ) );
				parent.normalize();
				data.filter( ( { type } ) => type === 'mwTabber' )
					.forEach( () => parent.append( document.createElement( 'hr' ) ) );
			}
		};
		return converter;
	}

	// Applies its operations to an array of data
	function FakeTransactionBuilder() {
		const ops = [];
		const transaction = {
			apply( data ) {
				const from = data.slice();
				const to = [];
				ops.forEach( ( op ) => op( from, to ) );
				expect( from ).toHaveLength( 0 );
				return to;
			}
		};
		this.pushRetain = ( length ) => {
			ops.push( ( from, to ) => to.push( ...from.splice( 0, length ) ) );
		};
		this.pushAttributeChanges = ( attributes ) => {
			ops.push( ( from ) => {
				from[ 0 ] = Object.assign( {}, from[ 0 ], { attributes } );
			} );
		};
		this.pushReplacement = ( doc, offset, length, data ) => {
			transaction.replaced = [ length, data.length ];
			ops.push( ( from, to ) => {
				expect( to ).toHaveLength( offset );
				from.splice( 0, length );
				to.push( ...data );
			} );
		};
		this.getTransaction = () => transaction;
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
			batchPush: ( array, items ) => items.forEach( ( item ) => array.push( item ) ),
			compare: ( a, b ) => JSON.stringify( a ) === JSON.stringify( b ),
			getNodeHtml: ( node ) => node.textContent,
			dm: {
				BranchNode: Base,
				FocusableNode: Base,
				Converter: { static: { renderHtmlAttributeList: () => {} } },
				modelRegistry: { register: () => {} },
				nodeFactory: {
					getDataElement: ( type ) => open(
						type, ve.copy( Tabber.static.defaultAttributes )
					)
				},
				TransactionBuilder: FakeTransactionBuilder
			}
		} );
		vi.stubGlobal( 'mw', { libs: { ve: {
			normalizeParsoidResourceName: ( name ) => decodeURIComponent( name ).slice( 2 ).replace( /_/g, ' ' )
		} } } );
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

	describe( 'newChangeTransaction', () => {
		const before = text( 'before' );
		const after = text( 'after' );
		const old = tabber( NEW,
			tab( 'A', text( 'a' ) ),
			tab( 'B', [ ...text( 'b' ), ...subtabs( tab( 'S', text( 's' ) ) ) ] ),
			tab( 'C', text( 'c' ) )
		);

		it.each( [
			[ 'only a label', ( tabs ) => {
				tabs[ 2 ].element = tab( 'New', [] )[ 0 ];
			}, [ 0, 0 ] ],
			[ 'a label, and adds a tab at the end', ( tabs ) => {
				tabs[ 0 ].element = tab( 'New', [] )[ 0 ];
				tabs.push( { level: 0, element: tab( 'D', [] )[ 0 ], content: text( 'd' ) } );
			}, [ 0, 5 ] ],
			[ 'the order', ( tabs ) => tabs.unshift( tabs.pop() ), [ 22, 22 ] ],
			[ 'the number of tabs', ( tabs ) => tabs.splice( 0, 1 ), [ 5, 0 ] ]
		] )( 'changes %s', ( name, change, replaced ) => {
			const data = [ ...before, ...old, ...after ];
			const doc = { data: { getLength: () => data.length }, getData: () => old };
			const range = { start: before.length, end: before.length + old.length };
			const tabs = Tabber.static.getTabs( old );
			change( tabs );
			const newData = tabber(
				{ ...NEW, attrs: { default: '2' } }, Tabber.static.getDataFromTabs( tabs )
			);

			const transaction = Tabber.static.newChangeTransaction( doc, range, newData );
			expect( transaction.apply( data ) ).toEqual( [ ...before, ...newData, ...after ] );
			expect( transaction.replaced ).toEqual( replaced );
		} );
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

	it( 'reads pasted HTML with a panel that has no label', () => {
		const element = document.createElement( 'div' );
		element.innerHTML = '<div class="tabber__header"><nav class="tabber__tabs">' +
			'<a class="tabber__tab"> A </a></nav></div><div class="tabber__section">' +
			'<div class="tabber__panel" id="a"></div><div class="tabber__panel"></div></div>';
		const data = Tabber.static.toDataElement( [ element ], createConverter() );
		expect( data.filter( ( { type } ) => type === 'mwTabberTab' ).map( ( { attributes } ) => attributes ) )
			.toEqual( [ { label: 'A', labelHtml: null, id: 'a', isDefault: false } ] );
	} );

	it( 'reads the subtabs of a tab, and leaves the HTML as it was', () => {
		const html = ( label, attributes, content ) => `<div${ attributes }>` +
			`<div class="tabber__header"><nav class="tabber__tabs"><a class="tabber__tab">${ label }</a></nav></div>` +
			`<div class="tabber__section"><div class="tabber__panel">${ content }</div></div></div>`;
		const element = document.createElement( 'div' );
		element.innerHTML = html( 'A', '', `a${ html( 'S', ' data-mw-tabber-subtabs=""', 's' ) }\n` );
		const before = element.innerHTML;
		const data = Tabber.static.toDataElement( [ element.firstChild ], createConverter() );
		expect( data.map( ( { type } ) => type ) ).toEqual( [
			'mwTabberEditable', 'mwTabberTab',
			'mwTabberEditable', 'mwTabberTab', '/mwTabberTab', '/mwTabberEditable',
			'/mwTabberTab', '/mwTabberEditable'
		] );
		expect( element.innerHTML ).toBe( before );
	} );

	it( 'sends the old source only for a tabber that was on the page', () => {
		const mw = { name: 'tabber', attrs: { default: '2' }, body: { extsrc: 'A=a' } };
		const data = tabber( mw, tab( 'A', text( 'a' ) ) );
		expect( JSON.parse( toDom( data ).getAttribute( 'data-mw' ) ) ).toEqual( { ...mw, body: {} } );

		data[ 0 ].originalDomElementsHash = 'h1';
		expect( JSON.parse( toDom( data ).getAttribute( 'data-mw' ) ) ).toEqual( mw );
	} );

	it.each( [
		[ 'kept', null, locked, 'x', true ],
		[ 'replaced', null, text( 'new' ), '', false ],
		[ 'extended', null, [ ...locked, ...text( 'new' ) ], '', false ],
		[ 'moved into another tab', 'a', locked, 'x', true ]
	] )( 'finds the source of locked content that was %s', ( name, tabId, content, id, isLocked ) => {
		const panel = toDom( tabber( {}, tab( 'A', content, { id: tabId } ) ) )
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
		expect( copiedTab.attributes.id ).toBe( null );

		const [ original, originalTab, originalContent ] = read( false );
		expect( original.attributes.mw.body ).toEqual( { extsrc: 'old' } );
		expect( originalTab.attributes.id ).toBe( null );
		expect( originalContent ).toMatchObject( { type: 'mwTabberLocked', attributes: { id: 'a' } } );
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
		const panel = ( level, attributes, value, isDefault = false ) => ( {
			level,
			defaultCheckbox: { isSelected: () => isDefault },
			labelInput: { getValue: () => value },
			tab: { level: 0, element: { type: 'mwTabberTab', attributes }, content: [ 'x' ] }
		} );
		const tabs = Dialog.prototype.getChangedTabs.call( { tabPanels: [
			panel( 0, { label: 'A', labelHtml: '<i>A</i>', id: 'a', isDefault: true }, 'A' ),
			panel( 1, { label: 'B', labelHtml: '<i>B</i>', id: 'b' }, ' New ' ),
			panel( 0, { label: 'C', labelHtml: null, id: 'c' }, 'C', true )
		] } );

		expect( tabs.map( ( { level, element } ) => ( { level, ...element.attributes } ) ) )
			.toEqual( [
				{ level: 0, label: 'A', labelHtml: '<i>A</i>', id: 'a', isDefault: false },
				{ level: 1, label: 'New', labelHtml: null, id: 'b', isDefault: false },
				{ level: 0, label: 'C', labelHtml: null, id: 'c', isDefault: true }
			] );
		expect( tabs.every( ( { content } ) => content[ 0 ] === 'x' ) ).toBe( true );
	} );
} );
