/* fallkartei-build:1.7.3 */
import('./app-controller.js').then(({startApp})=>startApp()).catch((error)=>{
  console.error(error);
  const loading=document.getElementById('loadingScreen');
  if(loading){loading.innerHTML='<strong>Die App konnte nicht gestartet werden.</strong><span>Bitte versuche es erneut. Deine persönlichen Daten bleiben erhalten.</span><button type="button" class="button primary">Erneut versuchen</button>';loading.querySelector('button').addEventListener('click',()=>location.reload());}
});
