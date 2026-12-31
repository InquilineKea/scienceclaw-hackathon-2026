// Keep historical deep links to the renamed explorer, including ?query and #rheology.
const target=new URL("../organoid-model-and-hydrogel-rheology/",window.location.href);
target.search=window.location.search;
target.hash=window.location.hash;
window.location.replace(target.href);
