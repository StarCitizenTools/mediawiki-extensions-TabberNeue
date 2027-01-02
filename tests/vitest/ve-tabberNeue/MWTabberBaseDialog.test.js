const PATH = '../../../modules/ve-tabberNeue/ve.ui.MWTabberBaseDialog.js';

describe( 've.ui.MWTabberBaseDialog default tab', () => {
	let Dialog;

	beforeAll( async () => {
		vi.stubGlobal( 'OO', {
			inheritClass: ( child ) => {
				child.static = {};
			},
			ui: { deferMsg: ( key ) => key }
		} );
		vi.stubGlobal( 've', { ui: {} } );
		await import( PATH );
		Dialog = ve.ui.MWTabberBaseDialog;
	} );

	afterAll( () => {
		vi.unstubAllGlobals();
	} );

	/**
	 * @param {string[]} labels
	 * @return {Object} A dialog with a tab for each label
	 */
	function makeDialog( labels ) {
		const dialog = Object.create( Dialog.prototype );
		dialog.tabPanels = labels.map( ( label ) => {
			let selected = false;
			const tabPanel = {
				inputs: { label: { getValue: () => label } },
				defaultCheckbox: {
					isSelected: () => selected,
					setSelected: ( value ) => {
						if ( value !== selected ) {
							selected = value;
							dialog.onDefaultTabChange( tabPanel, value );
						}
					}
				}
			};
			return tabPanel;
		} );
		return dialog;
	}

	function open( labels, value ) {
		const dialog = makeDialog( labels );
		const attrs = value === undefined ? {} : { default: value };
		dialog.loadDefaultTab( attrs );
		return {
			dialog,
			save: () => {
				dialog.saveDefaultTab( attrs );
				return attrs.default;
			}
		};
	}

	it( 'follows the tab when tabs before it are removed or moved', () => {
		const { dialog, save } = open( [ 'A', 'B', 'C' ], '2' );
		dialog.tabPanels.shift();
		expect( save() ).toBe( '1' );
		dialog.tabPanels.reverse();
		expect( save() ).toBe( '2' );
	} );

	it( 'drops the attribute when its tab is removed or unticked', () => {
		const removed = open( [ 'A', 'B' ], '2' );
		removed.dialog.tabPanels.pop();
		expect( removed.save() ).toBeUndefined();

		const unticked = open( [ 'A', 'B' ], '2' );
		unticked.dialog.tabPanels[ 1 ].defaultCheckbox.setSelected( false );
		expect( unticked.save() ).toBeUndefined();
	} );

	it( 'keeps only one tab ticked', () => {
		const { dialog, save } = open( [ 'A', 'B', 'C' ], '2' );
		dialog.tabPanels[ 2 ].defaultCheckbox.setSelected( true );
		expect( dialog.tabPanels[ 1 ].defaultCheckbox.isSelected() ).toBe( false );
		expect( save() ).toBe( '3' );
	} );

	it( 'does not count tabs without a label, as the parser leaves them out', () => {
		const { dialog, save } = open( [ 'A', '', 'B' ], '2' );
		expect( dialog.tabPanels[ 2 ].defaultCheckbox.isSelected() ).toBe( true );
		expect( save() ).toBe( '3' );
	} );

	it.each( [ '9', '0', 'B', '{{{1|2}}}' ] )( 'keeps %s, which points to no tab', ( value ) => {
		expect( open( [ 'A', 'B' ], value ).save() ).toBe( value );
	} );

	it( 'does not count subtabs', () => {
		const { dialog, save } = open( [ 'A', 'A1', 'B' ], undefined );
		dialog.tabPanels[ 1 ].level = 1;
		dialog.loadDefaultTab( { default: '2' } );
		expect( dialog.tabPanels[ 2 ].defaultCheckbox.isSelected() ).toBe( true );
		expect( save() ).toBe( '2' );
	} );

	it( 'adds no attribute to a tabber without one', () => {
		expect( open( [ 'A', 'B' ] ).save() ).toBeUndefined();
	} );
} );
