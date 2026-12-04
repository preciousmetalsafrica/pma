'use strict';
document.querySelector('.pma-language')?.addEventListener('change',event=>{
  const target=event.target.value;
  if(/^\/(?:index\.html|(?:es|de|ar|it|ja|ko|pt)\/index\.html)$/.test(target)) location.assign(target);
});
