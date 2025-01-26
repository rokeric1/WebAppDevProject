function postaviCarousel(glavniElement, sviElementi, indeks=0){

    if(glavniElement == null || glavniElement == undefined || sviElementi.length == 0 || indeks < 0 || indeks >= sviElementi.length){
        return null ;
    }

    // const pomocna = Array.from(sviElementi);
    // let elementi = pomocna.map(x => x.innerHTML);

    const elementi = Array.from(sviElementi);



    function fnLijevo(){
        indeks = indeks-1;
        if(indeks < 0 ) indeks = elementi.length-1;
        glavniElement.innerHTML = elementi[indeks].outerHTML;
       

    }
    function fnDesno(){
        indeks = indeks+1;
        if(indeks == elementi.length ) indeks = 0;
        glavniElement.innerHTML = elementi[indeks].outerHTML;

        // let pom = elementi.shift();
        // elementi.push(pom);

        // for(let i=0;i<sviElementi.length;i++){
        //     sviElementi[i].innerHTML = elementi[i];
        // }  

}

    return {fnLijevo, fnDesno}
}