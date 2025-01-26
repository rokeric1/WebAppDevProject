document.addEventListener('DOMContentLoaded', () => {
    
    fetch('/upiti/moji')
      .then(response => {
        if (!response.ok) {
          throw new Error('Failed to fetch data');
        }
        return response.json();
      })
      .then(upiti => {
        const upitiContainer = document.getElementById('upitiContainer');
        
        if (upiti.length === 0) {
          upitiContainer.innerHTML = '<p>Nemate nijedan upit.</p>';
          return;
        }
  
        upiti.forEach(upit => {
          const upitElement = document.createElement('div');
          upitElement.classList.add('upit');
          upitElement.innerHTML = `
            <p><strong>Upit za nekretninu ID: ${upit.id_nekretnine}</strong></p>
            <p>${upit.tekst_upita}</p>
          `;
          upitiContainer.appendChild(upitElement);
        });
      })
      .catch(error => {
        console.error('Error:', error);
        const upitiContainer = document.getElementById('upitiContainer');
        upitiContainer.innerHTML = '<p>Došlo je do greške prilikom učitavanja upita.</p>';
      });
  });
  