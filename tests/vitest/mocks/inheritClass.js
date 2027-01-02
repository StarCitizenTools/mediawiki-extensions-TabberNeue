/**
 * Does what OO.inheritClass does for the classes in the VisualEditor tests.
 *
 * @param {Function} child
 * @param {Function} parent
 */
module.exports = function inheritClass( child, parent ) {
	child.super = parent;
	child.static = Object.create( parent.static || {} );
	child.prototype = Object.create( parent.prototype );
};
