


const express = require('express');
const session = require("express-session");
const path = require('path');
const fs = require('fs').promises; // Using asynchronus API for file read and write
const bcrypt = require('bcrypt');

const db = require('./public/scripts/database')

const app = express();
const PORT = 3000;

app.use(session({
  secret: 'tajna sifra',
  resave: true,
  saveUninitialized: true
}));

app.use(express.static(__dirname + '/public'));

// Enable JSON parsing without body-parser
app.use(express.json());

/* ---------------- SERVING HTML -------------------- */

// Async function for serving html files
async function serveHTMLFile(req, res, fileName) {
  const htmlPath = path.join(__dirname, 'public/html', fileName);
  try {
    const content = await fs.readFile(htmlPath, 'utf-8');
    res.send(content);
  } catch (error) {
    console.error('Error serving HTML file:', error);
    res.status(500).json({ greska: 'Internal Server Error' });
  }
}

// Array of HTML files and their routes
const routes = [
  { route: '/nekretnine.html', file: 'nekretnine.html' },
  { route: '/detalji.html', file: 'detalji.html' },
  { route: '/meni.html', file: 'meni.html' },
  { route: '/prijava.html', file: 'prijava.html' },
  { route: '/profil.html', file: 'profil.html' },
  // Practical for adding more .html files as the project grows
];

// Loop through the array so HTML can be served
routes.forEach(({ route, file }) => {
  app.get(route, async (req, res) => {
    await serveHTMLFile(req, res, file);
  });
});

/* ----------- SERVING OTHER ROUTES --------------- */

// Async function for reading json data from data folder 
async function readJsonFile(filename) {
  const filePath = path.join(__dirname, 'data', `${filename}.json`);
  try {
    const rawdata = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(rawdata);
  } catch (error) {
    throw error;
  }
}

// Async function for reading json data from data folder 
async function saveJsonFile(filename, data) {
  const filePath = path.join(__dirname, 'data', `${filename}.json`);
  try {
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    throw error;
  }
}

/*
Checks if the user exists and if the password is correct based on korisnici.json data. 
If the data is correct, the username is saved in the session and a success message is sent.
*/


const loginAttempts = new Map(); 
const BLOCK_TIME = 60 * 1000; 
const MAX_ATTEMPTS = 3;

app.post('/login', async (req, res) => {
  const { username, password } = req.body;

  try {
    
    if (loginAttempts.has(username)) {
      const { attempts, blockedUntil } = loginAttempts.get(username);
      const now = new Date();

      if (blockedUntil && now < new Date(blockedUntil)) {
        return res.status(429).json({ greska: "Previse neuspjesnih pokusaja. Pokusajte ponovo za 1 minutu." });
      }
    }

   
    const korisnik = await db.Korisnik.findOne({ where: { username } });
    

    if (!korisnik) {
      const now = new Date();
      const logMessage = `[${now.toISOString()}] - username: "${username}" - status: "neuspješno"`;
      await fs.appendFile(path.join(__dirname, 'prijave.txt'), logMessage, 'utf-8');
      return res.json({ poruka: 'Neuspješna prijava' });
    }

    
    const isPasswordMatched = await bcrypt.compare(password, korisnik.password);

    if (isPasswordMatched) {
      req.session.username = korisnik.username;

    
      loginAttempts.delete(username);

      const now = new Date();
      const logMessage = `[${now.toISOString()}] - username: "${username}" - status: "uspješno"`;
      await fs.appendFile(path.join(__dirname, 'prijave.txt'), logMessage, 'utf-8');
      return res.json({ poruka: 'Uspješna prijava' });
    } else {
      const now = new Date();
      let currentAttempts = loginAttempts.get(username) || { attempts: 0, blockedUntil: null };

      currentAttempts.attempts += 1;
      if (currentAttempts.attempts >= MAX_ATTEMPTS) {
        currentAttempts.blockedUntil = now.getTime() + BLOCK_TIME;
        currentAttempts.attempts = 0; 
        loginAttempts.set(username, currentAttempts);

        const logMessage = `[${now.toISOString()}] - username: "${username}" - status: "neuspješno"`;
        await fs.appendFile(path.join(__dirname, 'prijave.txt'), logMessage, 'utf-8');
        return res.status(429).json({ greska: "Previse neuspjesnih pokusaja. Pokusajte ponovo za 1 minutu." });
      }

      loginAttempts.set(username, currentAttempts);

      const logMessage = `[${now.toISOString()}] - username: "${username}" - status: "neuspješno"`;
      await fs.appendFile(path.join(__dirname, 'prijave.txt'), logMessage, 'utf-8');
      return res.json({ poruka: 'Neuspješna prijava' });
    }
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ greska: 'Internal Server Error' });
  }
});








app.get('/nekretnine/top5', async (req, res) => {
  const { lokacija } = req.query;

  try {
    
    const nekretnine = await db.Nekretnina.findAll({
      where: {
        lokacija: lokacija
      },
      order: [
        ['datum_objave', 'DESC'] 
      ],
      limit: 5,
    });

    res.status(200).json(nekretnine); 
  } catch (error) {
    console.error('Error fetching properties:', error);
    res.status(500).json({ greska: 'Internal Server Error' });
  }
});



/*
Delete everything from the session.
*/
app.post('/logout', (req, res) => {
  // Check if the user is authenticated
  if (!req.session.username) {
    // User is not logged in
    return res.status(401).json({ greska: 'Neautorizovan pristup' });
  }

  // Clear all information from the session
  req.session.destroy((err) => {
    if (err) {
      console.error('Error during logout:', err);
      res.status(500).json({ greska: 'Internal Server Error' });
    } else {
      res.status(200).json({ poruka: 'Uspješno ste se odjavili' });
    }
  });
});

/*
Returns currently logged user data. First takes the username from the session and grabs other data
from the .json file.
*/


app.get('/korisnik', async (req, res) => {
 
  if (!req.session.username) {
   
    return res.status(401).json({ greska: 'Neautorizovan pristup' });
  }

  const username = req.session.username;

  try {
   
    const user = await db.Korisnik.findOne({ where: { username } });

    if (!user) {
      
      return res.status(401).json({ greska: 'Neautorizovan pristup' });
    }

   
    const userData = {
      id: user.id,
      ime: user.ime,
      prezime: user.prezime,
      username: user.username,
    };

    res.status(200).json(userData);
  } catch (error) {
    console.error('Error fetching user data:', error);
    res.status(500).json({ greska: 'Internal Server Error' });
  }
});


/*
Allows logged user to make a request for a property
*/



app.post('/upit', async (req, res) => {
  
  if (!req.session.username) {
    return res.status(401).json({ greska: 'Neautorizovan pristup' });
  }


  const { nekretnina_id, tekst_upita } = req.body;

  try {
    
    const loggedInUser = await db.Korisnik.findOne({
      where: { username: req.session.username },
    });
  

    if (!loggedInUser) {
      return res.status(400).json({ greska: 'Korisnik nije pronađen' });
    }

 
    const nekretnina = await db.Nekretnina.findByPk(nekretnina_id);

    if (!nekretnina) {
      return res.status(400).json({ greska: `Nekretnina sa id-em ${nekretnina_id} ne postoji` });
    }

    const currentInquiries = await db.Upit.count({
      where: {
        korisnikId: loggedInUser.id,
        nekretninaId: nekretnina.id,
      },
    });

    if (currentInquiries >= 3) {
      return res.status(429).json({ greska: "Previse upita za istu nekretninu." });
    }

   
    await db.Upit.create({
      korisnikId: loggedInUser.id,
      nekretninaId: nekretnina.id,
      tekst: tekst_upita,
    });

    res.status(200).json({ poruka: 'Upit je uspješno dodan' });
  } catch (error) {
    console.error('Error processing query:', error);
    res.status(500).json({ greska: 'Internal Server Error' });
  }
});





app.get('/upiti/moji', async (req, res) => {
  
  if (!req.session.username) {
    return res.status(401).json({ greska: 'Neautorizovan pristup' });
  }

  try {
   
    const loggedInUser = await db.Korisnik.findOne({
      where: { username: req.session.username },
    });

    if (!loggedInUser) {
      return res.status(404).json({ greska: 'Korisnik nije pronađen' });
    }

    
    const userQueries = await db.Upit.findAll({
      where: { korisnikId: loggedInUser.id },
      include: {
        model: db.Nekretnina,
        attributes: ['id', 'naziv'], 
      },
    });

   
    if (userQueries.length === 0) {
      return res.status(404).json([]);
    }

    
    const formattedQueries = userQueries.map(query => ({
      id_nekretnine: query.Nekretnina.id,
      tekst_upita: query.tekst,
    }));

    res.status(200).json(formattedQueries);
  } catch (error) {
    console.error('Error fetching user queries:', error);
    res.status(500).json({ greska: 'Internal Server Error' });
  }
});




app.get('/nekretnina/:id', async (req, res) => {
  try {
    const nekretninaId = parseInt(req.params.id);

    
    const nekretnina = await db.Nekretnina.findOne({
      where: { id: nekretninaId },
      include: {
        model: db.Upit,
        limit: 3, 
        order: [['createdAt', 'DESC']], 
      },
    });

    if (!nekretnina) {
      return res.status(404).json({ greska: 'Nekretnina nije pronađena' });
    }

    
    return res.status(200).json({
      id: nekretnina.id,
      tip_nekretnine: nekretnina.tip_nekretnine,
      naziv: nekretnina.naziv,
      kvadratura: nekretnina.kvadratura,
      cijena: nekretnina.cijena,
      tip_grijanja: nekretnina.tip_grijanja,
      lokacija: nekretnina.lokacija,
      godina_izgradnje: nekretnina.godina_izgradnje,
      datum_objave: nekretnina.datum_objave,
      opis: nekretnina.opis,
      upiti: nekretnina.Upits, 
    });
  } catch (error) {
    console.error('Error fetching property:', error);
    res.status(500).json({ greska: 'Internal Server Error' });
  }
});





app.get('/next/upiti/nekretnina:id', async (req, res) => {
  try {
    const nekretninaId = parseInt(req.params.id);
    const page = parseInt(req.query.page);

    
    const nekretnina = await db.Nekretnina.findOne({
      where: { id: nekretninaId },
      include: {
        model: db.Upit,
        offset: page * 3, 
        limit: 3, 
        order: [['createdAt', 'DESC']], 
      },
    });

    if (!nekretnina) {
      return res.status(404).json({ greska: 'Nekretnina nije pronađena' });
    }

   
    if (nekretnina.Upits.length === 0) {
      return res.status(404).json([]);
    }

 
    return res.status(200).json(nekretnina.Upits);
  } catch (error) {
    console.error('Error fetching inquiries for property:', error);
    res.status(500).json({ greska: 'Internal Server Error' });
  }
});


/*
Updates any user field
*/
app.put('/korisnik', async (req, res) => {
  
  if (!req.session.username) {
   
    return res.status(401).json({ greska: 'Neautorizovan pristup' });
  }

 
  const { ime, prezime, username, password } = req.body;

  try {
  
    const loggedInUser = await db.Korisnik.findOne({
      where: { username: req.session.username }
    });

    if (!loggedInUser) {
      return res.status(401).json({ greska: 'Neautorizovan pristup' });
    }

 
    if (ime) loggedInUser.ime = ime;
    if (prezime) loggedInUser.prezime = prezime;
    if (username) loggedInUser.username = username;
    if (password) {
      
      const hashedPassword = await bcrypt.hash(password, 10);
      loggedInUser.password = hashedPassword;
    }

    
    await loggedInUser.save();

    res.status(200).json({ poruka: 'Podaci su uspješno ažurirani' });
  } catch (error) {
    console.error('Error updating user data:', error);
    res.status(500).json({ greska: 'Internal Server Error' });
  }
});


/*
Returns all properties from the file.
*/
app.get('/nekretnine', async (req, res) => {
  try {
   
    const nekretnine = await db.Nekretnina.findAll();

   
    res.status(200).json(nekretnine);
  } catch (error) {
    console.error('Error fetching properties data:', error);
    res.status(500).json({ greska: 'Internal Server Error' });
  }
});


/* ----------------- MARKETING ROUTES ----------------- */

// Route that increments value of pretrage for one based on list of ids in nizNekretnina
app.post('/marketing/nekretnine', async (req, res) => {
  const { nizNekretnina } = req.body;

  try {
    // Load JSON data
    let preferencije = await readJsonFile('preferencije');

    // Check format
    if (!preferencije || !Array.isArray(preferencije)) {
      console.error('Neispravan format podataka u preferencije.json.');
      res.status(500).json({ error: 'Internal Server Error' });
      return;
    }

    // Init object for search
    preferencije = preferencije.map((nekretnina) => {
      nekretnina.pretrage = nekretnina.pretrage || 0;
      return nekretnina;
    });

    // Update atribute pretraga
    nizNekretnina.forEach((id) => {
      const nekretnina = preferencije.find((item) => item.id === id);
      if (nekretnina) {
        nekretnina.pretrage += 1;
      }
    });

    // Save JSON file
    await saveJsonFile('preferencije', preferencije);

    res.status(200).json({});
  } catch (error) {
    console.error('Greška prilikom čitanja ili pisanja JSON datoteke:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.post('/marketing/nekretnina/:id', async (req, res) => {
  const { id } = req.params;

  try {
    // Read JSON 
    const preferencije = await readJsonFile('preferencije');

    // Finding the needed objects based on id
    const nekretninaData = preferencije.find((item) => item.id === parseInt(id, 10));

    if (nekretninaData) {
      // Update clicks
      nekretninaData.klikovi = (nekretninaData.klikovi || 0) + 1;

      // Save JSON file
      await saveJsonFile('preferencije', preferencije);

      res.status(200).json({ success: true, message: 'Broj klikova ažuriran.' });
    } else {
      res.status(404).json({ error: 'Nekretnina nije pronađena.' });
    }
  } catch (error) {
    console.error('Greška prilikom čitanja ili pisanja JSON datoteke:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.post('/marketing/osvjezi/pretrage', async (req, res) => {
  const { nizNekretnina } = req.body || { nizNekretnina: [] };

  try {
    // Read JSON 
    const preferencije = await readJsonFile('preferencije');

    // Finding the needed objects based on id
    const promjene = nizNekretnina.map((id) => {
      const nekretninaData = preferencije.find((item) => item.id === id);
      return { id, pretrage: nekretninaData ? nekretninaData.pretrage : 0 };
    });

    res.status(200).json({ nizNekretnina: promjene });
  } catch (error) {
    console.error('Greška prilikom čitanja ili pisanja JSON datoteke:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.post('/marketing/osvjezi/klikovi', async (req, res) => {
  const { nizNekretnina } = req.body || { nizNekretnina: [] };

  try {
    // Read JSON 
    const preferencije = await readJsonFile('preferencije');

    // Finding the needed objects based on id
    const promjene = nizNekretnina.map((id) => {
      const nekretninaData = preferencije.find((item) => item.id === id);
      return { id, klikovi: nekretninaData ? nekretninaData.klikovi : 0 };
    });

    res.status(200).json({ nizNekretnina: promjene });
  } catch (error) {
    console.error('Greška prilikom čitanja ili pisanja JSON datoteke:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Start server
db.initDatabase()
 .then(() => db.sequelize.sync({ force: true }))
 .then(() => {
app.listen(PORT, () => {
console.log(`Server is running on http://localhost:${PORT}`);
 });
 })
 .catch((err) => {
console.error("Failed to initialize database:", err);
 });
