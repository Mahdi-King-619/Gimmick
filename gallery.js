"use strict";
const cards=[...document.querySelectorAll(".lab-card")];
let activeFilter="all";

function filterCards(){
  const query=document.getElementById("labSearch").value.trim().toLowerCase();
  let visible=0;
  for(const card of cards){
    const matchesCategory=activeFilter==="all"||card.dataset.category===activeFilter;
    const matchesText=(card.dataset.search+" "+card.textContent).toLowerCase().includes(query);
    card.hidden=!(matchesCategory&&matchesText);
    if(!card.hidden)visible++;
  }
  document.getElementById("emptyState").hidden=visible>0;
}

document.querySelector(".filter-row").addEventListener("click",event=>{
  const button=event.target.closest("[data-filter]");
  if(!button)return;
  activeFilter=button.dataset.filter;
  document.querySelectorAll(".filter-chip").forEach(chip=>chip.classList.toggle("active",chip===button));
  filterCards();
});
document.getElementById("labSearch").addEventListener("input",filterCards);
