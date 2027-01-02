const examples = require( '../../fixtures/subtabs.json' );

const DIR = '../../../modules/ve-tabberNeue/';

describe( 've.ui.MWTabberDialog wikitext', () => {
	let Dialog;

	beforeAll( async () => {
		vi.stubGlobal( 'OO', {
			inheritClass: ( child ) => {
				child.static = {};
			},
			ui: { deferMsg: ( key ) => key }
		} );
		vi.stubGlobal( 've', {
			ui: { MWTabberBaseDialog: {}, windowFactory: { register: () => {} } },
			dm: {}
		} );
		await import( DIR + 've.ui.MWTabberTree.js' );
		await import( DIR + 've.ui.MWTabberDialog.js' );
		Dialog = ve.ui.MWTabberDialog;
	} );

	afterAll( () => {
		vi.unstubAllGlobals();
	} );

	function parse( wikitext ) {
		const dialog = Object.create( Dialog.prototype );
		dialog.constructor = Dialog;
		return dialog.parseTabsFromWikitext( wikitext );
	}

	function convert( tabs ) {
		const input = ( value ) => ( { getValue: () => value } );
		return Dialog.prototype.convertTabsToWikitext.call( {
			constructor: Dialog,
			tabPanels: tabs.map( ( { label, content, level } ) => ( {
				level, labelInput: input( label ), contentInput: input( content )
			} ) )
		} );
	}

	// TabSegmentSplitterTest checks the same examples in PHP
	it.each( examples )( 'finds the same tabs as PHP: $name', ( { wikitext, tabs } ) => {
		expect( parse( wikitext ) ).toEqual( tabs );
	} );

	it( 'writes the tabs it read back the same way', () => {
		const levels = Array.from( { length: 10 }, ( _, i ) => `|${ '-'.repeat( i + 1 ) }|L${ i } =\nx${ i }` );
		const wikitext = '\n' + [
			...levels,
			'|--|Skipped =\n|----|text',
			'|-|Empty =\n',
			'|--|Table =\n{|\n|---||\n| a\n|}'
		].join( '\n' ) + '\n';
		expect( convert( parse( wikitext ) ) ).toBe( wikitext );
	} );

	it.each( [ '|| (or)', ':| x', '--| x', '| a' ] )( 'keeps a subtab labelled %s', ( label ) => {
		const tabs = [
			{ label: 'A', content: 'a', level: 0 },
			{ label, content: 'b', level: 1 }
		];
		expect( parse( convert( tabs ) ) ).toEqual( tabs );
	} );

	it( 'keeps a tab without a label for the user to fix', () => {
		expect( parse( '|-|no label' ) ).toEqual( [ { label: '', content: 'no label', level: 0 } ] );
	} );
} );
