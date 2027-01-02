const inheritClass = require( '../mocks/inheritClass.js' );
const DIR = '../../../modules/ve-tabberNeue/';

describe( 've.ui.MWTabberTranscludeDialog', () => {
	let Dialog;

	beforeAll( async () => {
		vi.stubGlobal( 'OO', {
			inheritClass,
			ui: {
				deferMsg: ( key ) => key,
				msg: ( key, ...names ) => [ key.split( '-error-' )[ 1 ], ...names ].join( ' ' )
			}
		} );
		vi.stubGlobal( 've', {
			copy: ( value ) => JSON.parse( JSON.stringify( value ) ),
			ui: { MWExtensionDialog: function () {}, windowFactory: { register: () => {} } },
			dm: {}
		} );
		vi.stubGlobal( '$', { when: ( ...promises ) => Promise.all( promises ) } );
		await import( DIR + 've.ui.MWTabberBaseDialog.js' );
		await import( DIR + 've.ui.MWTabberTranscludeDialog.js' );
		Dialog = ve.ui.MWTabberTranscludeDialog;
	} );

	afterAll( () => {
		vi.unstubAllGlobals();
	} );

	function makeDialog( tabs = [] ) {
		const input = ( value ) => ( {
			getValue: () => value,
			getValidity: () => value ? Promise.resolve() : Promise.reject(),
			setValidityFlag: vi.fn()
		} );
		const dialog = Object.create( Dialog.prototype );
		dialog.constructor = Dialog;
		dialog.tabPanels = tabs.map( ( tab ) => ( {
			tab, level: 0, inputs: { label: input( tab.label ), page: input( tab.page ) }
		} ) );
		return dialog;
	}

	it( 'reads pages and labels, and leaves out lines without a label', () => {
		expect( makeDialog().parseTabsFromWikitext( '\n Page | Label | more \nNo label\n\nB|\n' ) ).toEqual( [
			{ page: 'Page', label: 'Label | more', level: 0 },
			{ page: 'B', label: '', level: 0 }
		] );
		expect( makeDialog().parseTabsFromWikitext( '' ) ).toEqual( [] );
	} );

	it( 'writes what is in the inputs', () => {
		const dialog = makeDialog( [ { label: ' A ', page: ' P ' }, { label: 'B', page: 'Q' } ] );
		const tabs = dialog.tabPanels.map( ( tabPanel ) => dialog.getTab( tabPanel ) );
		expect( dialog.convertTabsToWikitext( tabs ) ).toBe( 'P|A\nQ|B' );
	} );

	it.each( [
		[ 'label', [ { label: 'A', page: 'P' }, { label: '', page: 'Q' } ], [ 1 ], [], 'empty-label Tab 2' ],
		[ 'page', [ { label: 'A', page: '' }, { label: 'B', page: 'Q' } ], [], [ 0 ], 'empty-page A' ],
		[
			'label and page', [ { label: 'A', page: '' }, { label: '', page: 'Q' } ],
			[ 1 ], [ 0 ], 'empty-both Tab 2 A'
		]
	] )( 'tells which tabs have no %s', async ( _, tabs, label, page, message ) => {
		const dialog = makeDialog( tabs );
		dialog.getTabName = ( index ) => tabs[ index ].label || `Tab ${ index + 1 }`;
		const invalid = await dialog.validateAllTabs();
		expect( invalid ).toEqual( { label, page } );
		expect( dialog.getValidationErrorMessage( invalid ) ).toBe( message );
		dialog.tabPanels.forEach( ( tabPanel, index ) => {
			expect( tabPanel.inputs.label.setValidityFlag )
				.toHaveBeenCalledWith( !label.includes( index ) );
			expect( tabPanel.inputs.page.setValidityFlag )
				.toHaveBeenCalledWith( !page.includes( index ) );
		} );
	} );
} );
