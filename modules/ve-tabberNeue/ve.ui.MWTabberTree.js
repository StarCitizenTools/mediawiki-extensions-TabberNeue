/**
 * Rules for a tree of tabs that is kept as a flat list in reading order. Each
 * item has a `level`, 0 for a main tab, and the items after it with a higher
 * level are its subtabs.
 *
 * The functions do not touch the DOM, and work on any list of objects with a
 * `level`.
 *
 * @class
 * @singleton
 */
ve.ui.MWTabberTree = {};

/**
 * Highest level a tab can have. The parser reads markers with up to ten dashes.
 */
ve.ui.MWTabberTree.MAX_LEVEL = 9;

/**
 * Get the index after the last subtab of a tab.
 *
 * @param {Object[]} items
 * @param {number} index
 * @return {number}
 */
ve.ui.MWTabberTree.getEnd = function ( items, index ) {
	let end = index + 1;
	while ( end < items.length && items[ end ].level > items[ index ].level ) {
		end++;
	}
	return end;
};

/**
 * Get the index of the tab before this one in the same tabber.
 *
 * @param {Object[]} items
 * @param {number} index
 * @return {number} -1 if it is the first one
 */
ve.ui.MWTabberTree.getPrevious = function ( items, index ) {
	let previous = index - 1;
	while ( previous >= 0 && items[ previous ].level > items[ index ].level ) {
		previous--;
	}
	return previous >= 0 && items[ previous ].level === items[ index ].level ? previous : -1;
};

/**
 * Get the index of the tab after this one in the same tabber.
 *
 * @param {Object[]} items
 * @param {number} index
 * @return {number} -1 if it is the last one
 */
ve.ui.MWTabberTree.getNext = function ( items, index ) {
	const end = this.getEnd( items, index );
	return end < items.length && items[ end ].level === items[ index ].level ? end : -1;
};

/**
 * Get the levels that a tab can have at a position, without a change to which
 * tab any other tab belongs to.
 *
 * @param {Object[]} items
 * @param {number} from Index of the tab, which takes its subtabs along
 * @param {number} to Index to insert it before, in the list as it is now
 * @param {number} [maxLevel]
 * @return {{min:number,max:number}|null} Null if it can't go there
 */
ve.ui.MWTabberTree.getLevelRange = function ( items, from, to, maxLevel = this.MAX_LEVEL ) {
	const end = this.getEnd( items, from );
	if ( to > from && to < end ) {
		return null;
	}
	const before = items[ ( to === end ? from : to ) - 1 ];
	const after = items[ to === from ? end : to ];
	const levels = items.slice( from, end ).map( ( item ) => item.level );
	const depth = Math.max( ...levels ) - items[ from ].level;
	const min = after ? after.level : 0;
	const max = before ? Math.min( before.level + 1, maxLevel - depth ) : 0;
	return min <= max ? { min, max } : null;
};

/**
 * Move a tab and its subtabs.
 *
 * @param {Object[]} items Changed in place, and so is the `level` of the moved items
 * @param {number} from
 * @param {number} to Index to insert it before, in the list as it is now
 * @param {number} level New level of the tab
 */
ve.ui.MWTabberTree.move = function ( items, from, to, level ) {
	const moved = items.splice( from, this.getEnd( items, from ) - from );
	const change = level - moved[ 0 ].level;
	moved.forEach( ( item ) => {
		item.level += change;
	} );
	items.splice( to > from ? to - moved.length : to, 0, ...moved );
};

/**
 * Get where each button moves a tab to.
 *
 * @param {Object[]} items
 * @param {number} index
 * @param {number} [maxLevel]
 * @return {Object.<string,{to:number,level:number}|null>} Null for a move that
 *  is not possible
 */
ve.ui.MWTabberTree.getMoves = function ( items, index, maxLevel = this.MAX_LEVEL ) {
	const level = items[ index ].level;
	const previous = this.getPrevious( items, index );
	const next = this.getNext( items, index );
	const range = this.getLevelRange( items, index, index, maxLevel );

	const parent = items.slice( 0, index ).map( ( item ) => item.level < level ).lastIndexOf( true );

	return {
		up: previous === -1 ? null : { to: previous, level },
		down: next === -1 ? null : { to: this.getEnd( items, next ), level },
		// Becomes the last subtab of the tab before it
		indent: previous === -1 || !range || range.max <= level ? null : { to: index, level: level + 1 },
		// Goes after its parent, so that the tabs after it keep theirs
		outdent: level === 0 ? null : { to: this.getEnd( items, parent ), level: level - 1 }
	};
};
