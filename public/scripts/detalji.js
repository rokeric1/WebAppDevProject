let carousel;

window.onload = function () {
   
    const urlParams = new URLSearchParams(window.location.search);
    const nekretninaId = urlParams.get('id');

    if (nekretninaId) {
       
        fetchNekretninaDetails(nekretninaId);
    }

    
    let glavni = document.getElementById('glavni');
    let elementi = document.getElementById('upiti');
    carousel = postaviCarousel(glavni, elementi);
}


function prosli() {
    if (carousel) carousel.fnLijevo();
}

function naredni() {
    if (carousel) carousel.fnDesno();
}

function fetchNekretninaDetails(id) {
    PoziviAjax.getNekretnina(id,(error,data1)=>{


        if(error){
            console.log("Greska");
        }
        const data=JSON.parse(data1);

        document.querySelector('#osnovno img').src = `../resources/stan/${data.id}.jpg`;
            document.querySelector('#nazivStana').textContent = `Naziv: ${data.naziv}`;
            document.querySelector('#kvadraturaStana').textContent = `Kvadratura: ${data.kvadratura} m²`;
            document.querySelector('#cijenaStana').textContent = `Cijena: ${data.cijena} KM`;

            document.querySelector('#grijanje').textContent = `Tip grijanja: ${data.tip_grijanja}`;
            document.querySelector('#lokacijaStana').textContent = `Lokacija: ${data.lokacija}`;

            document.querySelector('#god_izgradnje').textContent = `Godina izgradnje: ${data.godina_izgradnje}`;
            document.querySelector('#datum_objave_stana').textContent = `Datum objave oglasa: ${data.datum_objave}`;

            document.querySelector('#opisStana').textContent = `Opis: ${data.opis}`;

            
            const upitiDiv = document.querySelector('#upiti');
            const gl = document.querySelector('.gupit');
            upitiDiv.innerHTML = ''; 
            let i=0;

            data.upiti.forEach(upit => {
                const upitDiv = document.createElement('div');
                upitDiv.classList.add('upit');
                upitDiv.innerHTML = `
                    <p><strong>${upit.korisnik_id}:</strong></p>
                    <p>${upit.tekst_upita}</p>
                `;
                upitiDiv.appendChild(upitDiv);
                if(i==0){
                    gl.innerHTML=upitDiv.innerHTML;
                    i=1;
                }
                
            });
});
    
         
        
}





function showTop5Nekretnina() {

    const lokacija = document.getElementById('lokacijaStana').textContent.replace('Lokacija: ', '');
    

    PoziviAjax.getTop5Nekretnina(lokacija,(error,data1)=>{


        if(error){
            console.log("Greska");
        }
        const data=JSON.parse(data1);
        
            
            const bc= document.querySelector('#bottomContainer');
            bc.innerHTML = ''; 
            

            data.forEach(nekretnina => {
                const nekDiv = document.createElement('div');
                nekDiv.classList.add('top5');
                nekDiv.innerHTML = `
                <img src="../resources/stan/${nekretnina.id}.jpg" alt="${nekretnina.naziv}">
                <h3>${nekretnina.naziv}</h3>
                <p>Kvadratura: ${nekretnina.kvadratura} m²</p>
                <p>Cijena: ${nekretnina.cijena} KM</p>
                <p>Godina izgradnje: ${nekretnina.godina_izgradnje}</p>
                <p>Lokacija: ${nekretnina.lokacija}</p>
            `;
            bc.appendChild(nekDiv);
                
                
            });

});
}
