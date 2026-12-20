const NORMAS_OFICIAIS='https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/participacao-social/conselhos-e-orgaos-colegiados/comissao-tripartite-partitaria-permanente/normas-regulamentadora/normas-regulamentadoras-vigentes/';
const NRS=[
[1,'Disposições gerais e gerenciamento de riscos ocupacionais','gro pgr inventário riscos psicossociais plano de ação','Aborda as disposições gerais de SST e o gerenciamento de riscos ocupacionais (GRO). O PGR é um instrumento de gestão que reúne informações para identificar, avaliar e controlar riscos. Consulte o texto vigente para os requisitos aplicáveis.'],
[2,'Inspeção prévia','inspeção prévia','A NR-2 consta como revogada na lista oficial do MTE.',true],
[3,'Embargo e interdição','embargo interdição grave iminente'],
[4,'Serviços especializados em segurança e medicina do trabalho','sesmt dimensionamento'],
[5,'Comissão interna de prevenção de acidentes e de assédio','cipa comissão assédio','Trata da CIPA, sua organização e atuação na prevenção de acidentes e doenças relacionadas ao trabalho e na abordagem do assédio. Consulte a norma vigente para composição, atribuições e regras de funcionamento.'],
[6,'Equipamentos de proteção individual','epi proteção individual capacete luva protetor auricular','Trata de equipamentos de proteção individual (EPI) e das responsabilidades relativas à sua seleção, fornecimento e uso. A consulta ao texto oficial é necessária para verificar obrigações específicas e o certificado de aprovação.'],
[7,'Programa de controle médico de saúde ocupacional','pcmso aso exames médicos ocupacionais'],
[8,'Edificações','edificação piso circulação'],
[9,'Avaliação e controle das exposições ocupacionais','agentes físicos químicos biológicos exposição ocupacional ruído calor poeira'],
[10,'Segurança em instalações e serviços em eletricidade','eletricidade elétrica choque eletricista aterramento'],
[11,'Transporte, movimentação, armazenagem e manuseio de materiais','empilhadeira transporte armazenamento movimentação materiais'],
[12,'Segurança em máquinas e equipamentos','máquina equipamento proteção máquina prensa','Abrange a prevenção de acidentes e agravos à saúde relacionados às máquinas e equipamentos. Requisitos específicos dependem das características do equipamento, de sua utilização e dos anexos aplicáveis.'],
[13,'Caldeiras, vasos de pressão, tubulações e tanques metálicos','caldeira pressão tubulação tanque'],
[14,'Fornos','forno'],
[15,'Atividades e operações insalubres','insalubridade insalubre adicional insalubridade'],
[16,'Atividades e operações perigosas','periculosidade perigoso adicional periculosidade'],
[17,'Ergonomia','ergonomia ergonômico postura aet aep organização trabalho','Trata da adaptação das condições de trabalho às características dos trabalhadores, incluindo aspectos da organização do trabalho. Verifique o texto oficial para a aplicação das avaliações ergonômicas e seus anexos.'],
[18,'Segurança e saúde na indústria da construção','construção obra canteiro'],
[19,'Explosivos','explosivos'],
[20,'Segurança com inflamáveis e combustíveis','inflamável inflamáveis combustíveis combustível'],
[21,'Trabalhos a céu aberto','céu aberto sol'],
[22,'Segurança e saúde na mineração','mineração mina'],
[23,'Proteção contra incêndios','incêndio incêndios brigada extintor emergência incêndio'],
[24,'Condições sanitárias e de conforto nos locais de trabalho','sanitário banheiro refeitório vestiário conforto'],
[25,'Resíduos industriais','resíduos industriais descarte'],
[26,'Sinalização de segurança','sinalização rótulo rotulagem cores fichas segurança'],
[27,'Registro profissional do técnico de segurança do trabalho','registro profissional técnico','A NR-27 consta como revogada na lista oficial do MTE.',true],
[28,'Fiscalização e penalidades','fiscalização multa penalidade'],
[29,'Segurança e saúde no trabalho portuário','porto portuário'],
[30,'Segurança e saúde no trabalho aquaviário','aquaviário embarcação'],
[31,'Segurança e saúde na agricultura e atividades rurais','agricultura pecuária silvicultura florestal aquicultura'],
[32,'Segurança e saúde em serviços de saúde','hospital saúde clínica enfermagem'],
[33,'Segurança e saúde em espaços confinados','espaço confinado espaços confinados'],
[34,'Segurança e saúde na construção, reparação e desmonte naval','naval estaleiro'],
[35,'Trabalho em altura','altura trabalho altura queda','Abrange medidas de prevenção relacionadas ao trabalho em altura. A aplicação depende das condições descritas na norma e do risco de queda; consulte o texto oficial antes de planejar ou executar uma atividade.'],
[36,'Segurança e saúde no abate e processamento de carnes','frigorífico carnes abate'],
[37,'Segurança e saúde em plataformas de petróleo','plataforma petróleo offshore'],
[38,'Segurança e saúde na limpeza urbana e manejo de resíduos sólidos','limpeza urbana resíduos sólidos coleta lixo']
];
function normalizeText(s){return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function lookupNR(q){
 q=String(q);if(/^\s*\d{1,2}\s*$/.test(q))return NRS.filter(n=>n[0]===Number(q));const explicit=[...q.matchAll(/\bNR\s*[-–]?\s*0?(\d{1,2})\b/gi)].map(m=>+m[1]);
 if(explicit.length)return NRS.filter(n=>explicit.includes(n[0]));
 const text=' '+normalizeText(q)+' ';
 if(!text.trim())return [];
 const scores=NRS.map(n=>[n,normalizeText(n[2]).split(' ').filter(t=>t.length>=3&&text.includes(' '+t+' ')).length]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
 return scores.slice(0,3).filter(x=>x[1]===scores[0][1]).map(x=>x[0]);
}
function answerLocal(q,context=[]){
 let matches=lookupNR(q);
 const sources=[{title:'MTE · Lista oficial de NRs e textos vigentes',url:NORMAS_OFICIAIS}];
 if(!matches.length&&/\b(essa|esta|dela|exemplo|objetivo|responsabilidade|itens|detalhe|explique|como funciona|mais)\b/i.test(q)){for(const x of [...context].reverse()){if(x.role==='user'&&(matches=lookupNR(x.text)).length)break}}
 if(!matches.length&&/\b(todas|lista|quais|quantas)\b/i.test(q)&&/\bnrs?\b/i.test(q))return {text:'A biblioteca possui as 38 numerações de NR-1 a NR-38. NR-2 e NR-27 foram revogadas. Escolha uma norma para ver objetivo, temas e exemplo:\n\n'+NRS.map(n=>'NR-'+n[0]+' · '+n[1]+(n[4]?' (revogada)':'')).join('\n'),sources};
 if(!matches.length)return {text:'Ainda não localizei a NR com segurança no índice offline. Você pode pesquisar pelo número (ex.: NR-6) ou por um assunto (EPI, CIPA, GRO, ergonomia, máquinas). O modo IA online pesquisa o texto vigente e seus anexos para questões específicas.',sources};
 let text=matches.slice(0,3).map(n=>{const d=NR_DETAILS[n[0]];return 'NR-'+n[0]+' — '+n[1]+(n[4]?' (REVOGADA)':'')+'\n\n1. Finalidade e aplicação\n'+d[0]+'\n\n2. Principais temas e responsabilidades\n'+d[1]+'\n\n3. Exemplo prático\n'+d[2]}).join('\n\n────────────────\n\n');
 return {text:text+'\n\nFonte: índice oficial do MTE. Resumo educativo, não transcrição da norma. Para requisitos exatos, itens, anexos, cálculos e enquadramento, consulte a versão vigente ou utilize o modo IA com fontes oficiais.',sources}
}
