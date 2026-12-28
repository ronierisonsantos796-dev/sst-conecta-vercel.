// Biblioteca educacional de primeiros socorros para adultos leigos.
// Referências consultadas em 27/12/2026; instruções do SAMU prevalecem.
const FA_SOURCES={
 samu:['Ministério da Saúde · SAMU 192','https://www.gov.br/saude/pt-br/composicao/saes/samu-192/samu-192'],
 manual:['SAMU São Paulo · Manual de primeiros socorros para leigos','https://prefeitura.sp.gov.br/documents/d/saude/manual_primeiros_socorros_para_leigos-pdf'],
 aha:['AHA e Cruz Vermelha Americana · Diretrizes de primeiros socorros 2024','https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines/'],
 bls:['AHA · Suporte básico de vida em adultos, 2025','https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-basic-life-support/'],
 avc:['Ministério da Saúde · AVC','https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/a/avc/avc'],
 seizure:['Secretaria de Saúde de Alagoas · Convulsões','https://www.saude.al.gov.br/convulsoes-em-alagoas-samu-registra-aumento-de-77-nos-atendimentos/'],
 burn:['Prefeitura de São Paulo · Cuidados com queimaduras','https://prefeitura.sp.gov.br/w/noticia/conheca-os-cuidados-e-como-agir-em-caso-de-acidente-com-queimadura'],
 poison:['Anvisa · Disque-Intoxicação','https://www.gov.br/anvisa/pt-br/assuntos/agrotoxicos/disque-intoxicacao'],
 mental:['Ministério da Saúde · Atendimento pré-hospitalar em saúde mental','https://bvsms.saude.gov.br/bvs/publicacoes/atendimento_pre_hospitalar_saude_mental_nocoes_urgencias.pdf'],
 ciatox:['CIATox de Santa Catarina · Primeiros socorros','https://ciatox.saude.sc.gov.br/index.php/servicos/primeiros-socorros'],
 drowning:['AHA · Atualização de ressuscitação após afogamento, 2024','https://cpr.heart.org/en/-/media/CPR-Files/CPR-Guidelines-Files/Highlights/2024_Drowning/Hghlghts_2024GLFU_Drowning_240927.pdf'],
 animals:['Ministério da Saúde · Acidentes por animais peçonhentos','https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/a/animais-peconhentos/acidentes-por-animais-peconhentos'],
};
const FA_STEPS=['Identificar a situação','Como ajudar','O que não fazer','Quando acionar o socorro'];
const FA_LESSONS=[
 ['inicio','Fundamentos','Avaliação inicial','✚','Avalie a cena e peça ajuda antes de aproximar-se.',[
 ['Observe situações que podem colocar você e a vítima em perigo: trânsito, fogo, máquinas, eletricidade, gases ou produtos químicos.','Se for seguro, converse com a pessoa e observe se responde e respira normalmente.'],
 ['Acione a brigada ou o responsável local. Peça a alguém para buscar o DEA e o material de primeiros socorros, se disponíveis.','Informe ao 192 o endereço, referências, o que aconteceu, quantidade de vítimas e estado de consciência e respiração. Siga o atendente.'],
 ['Não entre em área insegura e não faça resgate para o qual não tem treinamento.','Não ofereça alimentos, bebidas ou medicamentos a uma vítima com consciência alterada.'],
 ['Em falta de resposta, dificuldade respiratória, trauma grave, hemorragia intensa ou outro risco à vida, ligue 192. Para incêndio, salvamento e acesso perigoso, acione 193.','Não espere resposta pelo chat ou ligação de SST.']],['samu','manual']],
 ['rcp','Fundamentos','Parada cardiorrespiratória (RCP)','♥','Reconheça uma possível parada e inicie as compressões.',[
 ['A pessoa não responde e não apresenta respiração normal. Suspiros isolados e irregulares não são respiração normal.'],
 ['Peça o 192 e um desfibrilador externo automático (DEA). Em adulto, faça compressões firmes no centro do peito, 100–120 por minuto, cerca de 5–6 cm, permitindo retorno completo do tórax.','Se não tiver treinamento para ventilar, faça compressões contínuas na parada súbita de adulto e siga o atendente. Ligue o DEA e obedeça às instruções de voz.'],
 ['Não atrase as compressões procurando pulso se você é leigo. Não toque a pessoa quando o DEA indicar análise ou choque.','Em crianças, bebês, afogamento e outras causas respiratórias, técnicas e ventilações podem ser diferentes: siga a central de emergência.'],
 ['Ligue 192 imediatamente. Continue até o socorro assumir, surgirem sinais de vida, não ser seguro continuar ou você ficar incapaz de prosseguir.']],['bls','samu']],
 ['convulsao','Mal súbito','Convulsão','⚡','Proteja a pessoa de lesões durante a crise.',[
 ['Podem ocorrer movimentos involuntários, perda de consciência, rigidez ou olhar fixo. Observe o início e marque o tempo.'],
 ['Afaste objetos perigosos e proteja a cabeça com material macio. Após os movimentos, verifique a respiração. Se respirar e não houver suspeita de trauma, coloque-a de lado.','Fique junto e mantenha o ambiente tranquilo até a recuperação.'],
 ['Nunca coloque dedos, pano ou qualquer objeto na boca. Não tente segurar os movimentos nem oferecer água ou comida durante a crise.'],
 ['Ligue 192 se for a primeira crise, durar 5 minutos ou mais, repetir sem recuperação, houver lesão, alteração da respiração ou demora para recuperar a consciência.','Se não responder e não respirar normalmente, siga o protocolo de RCP e o atendente.']],['seizure','manual','samu']],
 ['malaise','Mal súbito','Mal-estar súbito','♡','Dê apoio e observe sinais de gravidade.',[
 ['Fraqueza, náusea, suor frio, tontura e palidez podem ter causas diferentes. Não tente diagnosticar pela aparência.'],
 ['Interrompa a atividade, leve a pessoa para local seguro e ajude-a a sentar ou deitar confortavelmente.','Observe a respiração, consciência e evolução dos sintomas; chame alguém para ajudar.'],
 ['Não obrigue a pessoa a levantar ou voltar ao trabalho. Não dê remédios de terceiros nem alimentos se estiver confusa ou sonolenta.'],
 ['Ligue 192 se houver desmaio, dificuldade de respirar, dor no peito, confusão, piora rápida, sinais de AVC ou mal-estar intenso. Se não houver sinais de gravidade, oriente avaliação de saúde.']],['manual','samu']],
 ['desmaio','Mal súbito','Desmaio','↓','Evite queda e verifique se a pessoa respira.',[
 ['A pessoa relata sensação de apagamento ou perde brevemente a consciência. Pode apresentar palidez e transpiração.'],
 ['Ajude-a a deitar em segurança. Se estiver alerta, mantenha repouso. Se estiver inconsciente, verifique a respiração.','Se respirar normalmente e não houver suspeita de trauma, mantenha de lado; se não respirar normalmente, acione 192 e inicie RCP.'],
 ['Não dê tapas, não jogue água no rosto, não use produtos para cheirar e não ofereça nada pela boca enquanto estiver inconsciente.'],
 ['Acione 192 especialmente se não recuperar prontamente, houver trauma, alteração respiratória, dor no peito, convulsão ou episódios repetidos. Desmaio merece avaliação clínica.']],['manual','aha','samu']],
 ['ansiedade','Mal súbito','Crise de ansiedade ou pânico','☁','Acolha sem presumir que todos os sintomas sejam ansiedade.',[
 ['Medo intenso, tremor, respiração rápida, palpitações e sensação de falta de ar podem ocorrer. Problemas físicos também podem causar sintomas parecidos.'],
 ['Fale com calma, reduza estímulos e ofereça local tranquilo. Pergunte o que costuma ajudar e incentive uma respiração confortável, lenta, sem forçar.','Permaneça disponível, respeite o espaço pessoal e ajude a buscar acompanhamento profissional.'],
 ['Não minimize o sofrimento, não force contato físico, não mande respirar em saco de papel nem ofereça medicamentos de terceiros.'],
 ['Dor no peito nova, perda de consciência, dificuldade respiratória importante, risco imediato de lesão ou quadro intenso/desconhecido exigem 192. Não atribua automaticamente à ansiedade.']],['mental','samu']],
 ['avc','Mal súbito','Suspeita de AVC','◉','Alteração súbita da face, força ou fala é sinal de alerta.',[
 ['Observe se um lado do rosto cai, um braço fica fraco ou se a fala muda de repente. Podem surgir alterações visuais, equilíbrio difícil ou dor de cabeça abrupta.'],
 ['Ligue 192 imediatamente. Anote quando começou ou quando a pessoa foi vista bem pela última vez.','Mantenha-a em repouso seguro e acompanhe consciência e respiração.'],
 ['Não espere desaparecer. Não dê comida, líquidos ou medicamentos por conta própria, mesmo que a pessoa pareça melhorar.'],
 ['Qualquer sinal súbito compatível, mesmo passageiro, requer atendimento urgente. Informe ao SAMU a hora dos primeiros sinais.']],['avc','samu']],
 ['peito','Mal súbito','Dor no peito / suspeita de infarto','♥','Interrompa esforço e peça socorro.',[
 ['Pressão ou desconforto no peito, dor irradiada, suor frio, náusea, falta de ar ou sensação de desfalecimento podem indicar problema grave.'],
 ['Ligue 192. Ajude a pessoa a descansar na posição mais confortável e fique junto, observando a respiração.','Se perder a consciência e não respirar normalmente, inicie RCP e use DEA conforme orientação.'],
 ['Não faça a pessoa caminhar, dirigir ou retornar ao serviço. Não medique por conta própria.'],
 ['Dor torácica súbita ou inexplicada, especialmente se acompanhada de outros sintomas, exige avaliação de urgência.']],['aha','samu']],
 ['resp','Mal súbito','Falta de ar / crise respiratória','≈','Ajude a respirar com conforto e reconheça gravidade.',[
 ['Fala entrecortada, esforço para respirar, chiado, coloração azulada ou confusão podem indicar comprometimento respiratório.'],
 ['Mantenha a pessoa em posição confortável, geralmente sentada. Afaste fumaça ou irritantes somente se for seguro.','Se tiver plano médico e inalador próprio prescrito, auxilie no uso conforme orientação dela e do 192.'],
 ['Não force a deitar, não ofereça remédios alheios e não exponha o socorrista a fumaça ou gases.'],
 ['Ligue 192 se falta de ar for importante, súbita, piorar, houver confusão, lábios azulados ou dor no peito. Em parada respiratória, siga a central.']],['aha','samu']],
 ['hipo','Mal súbito','Hipoglicemia','◇','Açúcar baixo pode causar alteração de consciência.',[
 ['Em pessoas com diabetes, tremores, suor, fraqueza, fome, confusão ou sonolência podem indicar açúcar baixo. Se houver medidor acessível, ajude a verificar sem atrasar socorro.'],
 ['Se a pessoa estiver plenamente acordada e puder engolir, auxilie-a a consumir glicose de ação rápida de acordo com seu plano de tratamento.','Observe a resposta. Se não melhorar em 10 minutos, chame 192.'],
 ['Nunca ofereça glicose, líquidos ou alimentos para quem não consegue engolir, está inconsciente ou convulsionando. Não aplique insulina.'],
 ['Ligue 192 se houver convulsão, desmaio, incapacidade de engolir ou ausência de melhora. Siga orientação médica.']],['aha','samu']],
 ['alergia','Mal súbito','Reação alérgica grave (anafilaxia)','!','Inchaço e dificuldade de respirar podem ser emergência.',[
 ['Inchaço de lábios, língua ou rosto, sensação de garganta fechando, dificuldade respiratória, urticária disseminada ou desmaio após exposição a um possível alérgeno.'],
 ['Ligue 192 sem esperar. Se a pessoa tiver autoinjetor de adrenalina prescrito, ajude-a a usá-lo de acordo com o plano médico e as instruções do dispositivo.','Observe a respiração e evite que a pessoa se levante de repente.'],
 ['Não espere o quadro passar, não dê medicação alheia e não trate comprimidos como substitutos do atendimento de emergência.'],
 ['Suspeita de anafilaxia exige socorro imediato, inclusive se houver melhora após a medicação prescrita.']],['aha','samu']],
 ['engasgo','Traumas e acidentes','Engasgo em adulto','↕','Distinga tosse eficaz de obstrução grave.',[
 ['Se a pessoa consegue tossir com força, respirar e falar, incentive a tosse. Se não consegue falar, tossir eficazmente ou respirar, a obstrução pode ser grave.'],
 ['Peça a alguém para ligar 192. No adulto consciente com obstrução grave, alterne 5 golpes entre as escápulas e 5 compressões abdominais. Na gestação avançada ou se não conseguir envolver o abdômen, faça compressões torácicas em vez das abdominais.','Se perder a consciência, deite com cuidado, inicie RCP e retire apenas objeto claramente visível na boca.'],
 ['Não faça varredura cega com os dedos. Não ofereça água nem bata nas costas de alguém que está tossindo eficazmente. A técnica de bebês é diferente.'],
 ['Obstrução grave exige 192 imediatamente. Mesmo após a desobstrução, procure avaliação se houve manobras ou persistem sintomas.']],['bls','samu']],
 ['sangue','Traumas e acidentes','Hemorragias e cortes','✦','Pare o sangramento com pressão direta.',[
 ['Sangue abundante, ferida profunda, encharcamento rápido, palidez ou fraqueza podem indicar sangramento grave.'],
 ['Use luvas ou uma barreira, se disponíveis. Aplique pressão direta firme com gaze ou pano limpo. Se encharcar, mantenha a pressão e coloque mais material por cima.','Em hemorragia grave de membro, equipamento e treinamento específicos podem ser necessários; siga o 192.'],
 ['Não remova objeto cravado; faça pressão ao redor. Não use substâncias caseiras nem improvise torniquetes sem orientação/treinamento.'],
 ['Sangramento intenso, incontrolável, ferida profunda, perda de consciência ou sinais de choque: 192.']],['aha','manual','samu']],
 ['fratura','Traumas e acidentes','Queda, fratura e trauma de coluna','⚠','Proteja a pessoa contra movimentação desnecessária.',[
 ['Dor forte, deformidade, edema, dificuldade de mover, queda de altura, pancada na cabeça ou suspeita de lesão na coluna.'],
 ['Interrompa o risco, chame o socorro e mantenha a pessoa na posição encontrada se o local for seguro. Apoie o membro sem tentar corrigir deformidades.','Observe a respiração e consciência. Siga a regulação médica caso seja necessário mover ou fazer RCP.'],
 ['Não force os ossos a voltar ao lugar. Não erga a vítima, não retire capacete sem necessidade e não movimente pescoço ou coluna sem orientação, exceto para escapar de perigo imediato ou preservar a vida.'],
 ['Queda de altura, trauma de cabeça com alteração de consciência, fratura exposta, dor intensa, perda de sensibilidade ou suspeita de coluna: 192/193.']],['manual','aha','samu']],
 ['queimadura','Traumas e acidentes','Queimadura térmica','♨','Interrompa o calor e resfrie a área.',[
 ['Contato com líquido quente, chama ou superfície aquecida pode causar dor, vermelhidão, bolhas ou lesão profunda.'],
 ['Afaste a fonte de calor se for seguro. Resfrie a região com água corrente limpa, fresca (não gelada), por cerca de 20 minutos, mantendo o restante do corpo aquecido.','Retire acessórios e roupa solta antes do edema, sem arrancar tecido aderido. Proteja com material limpo, sem apertar.'],
 ['Não use gelo direto, manteiga, pasta de dente, café ou pomadas caseiras. Não rompa bolhas.'],
 ['Acione 192/193 nas queimaduras extensas, profundas, elétricas, químicas, de face/mãos/genitais ou suspeita de inalação de fumaça. Lesões menores também podem precisar de avaliação.']],['burn','manual','aha']],
 ['eletrico','Traumas e acidentes','Choque elétrico','ϟ','Não encoste na vítima enquanto houver energia.',[
 ['Fio, máquina ou instalação energizada podem manter risco de corrente elétrica, arco e incêndio. A vítima pode ter lesões internas mesmo sem marca evidente.'],
 ['Isole a área e solicite desligamento por pessoa autorizada. Em rede de alta tensão, fique afastado e chame Bombeiros e concessionária.','Somente após confirmação de cena segura, avalie a resposta e respiração; se necessário, inicie RCP e siga o 192.'],
 ['Não toque a vítima, equipamento ou cabo energizado. Não tente improvisar resgate com objetos, água ou ferramentas.'],
 ['Acione 192 e, se houver risco elétrico ou necessidade de salvamento, 193. Qualquer choque relevante requer avaliação de saúde.']],['manual','samu']],
 ['quimico','Riscos ocupacionais','Contato com produto químico','⚗','Proteja-se e interrompa a exposição em segurança.',[
 ['Respingos, vapores e contato com produtos podem causar ardor, lesões nos olhos, tosse, falta de ar ou intoxicação.'],
 ['Afaste-se da fonte, avise a equipe de emergência e consulte a FDS do produto. Em respingos nos olhos, inicie irrigação abundante com água limpa assim que seguro e siga a FDS e as orientações médicas.','Remova roupas contaminadas com proteção adequada, seguindo a FDS; use chuveiro/lava-olhos quando indicado.'],
 ['Não neutralize um produto com outro. Não entre em área contaminada sem proteção e treinamento. Produtos reativos com água requerem instruções específicas da FDS.'],
 ['Contato grave, olhos atingidos, falta de ar ou substância desconhecida exigem avaliação urgente. Ligue 192 e consulte Disque-Intoxicação, 0800 722 6001.']],['manual','ciatox','poison','samu']],
 ['intox','Riscos ocupacionais','Intoxicação e inalação de gases','!','Evite tornar-se outra vítima.',[
 ['Suspeite quando houver exposição a produto tóxico, vapores ou gases e sintomas como vômitos, sonolência, confusão ou dificuldade respiratória.'],
 ['Acione ajuda. Se for possível sem risco, leve a pessoa para área ventilada. Informe o nome do produto e tipo de exposição, mantendo a embalagem/FDS disponível sem contaminar outras pessoas.','Ligue 192 em situação grave e procure orientação do Disque-Intoxicação (0800 722 6001).'],
 ['Não provoque vômito, não dê leite ou neutralizantes e não entre em espaço confinado, tanque ou área gaseificada para retirar a vítima sem equipe especializada.'],
 ['Dificuldade de respirar, alteração de consciência, convulsão ou suspeita de exposição importante: 192; resgate em atmosfera perigosa: 193.']],['manual','ciatox','poison','samu']],
 ['calor','Riscos ocupacionais','Estresse térmico e insolação','☀','Resfrie rapidamente e observe alteração mental.',[
 ['Ambiente quente e esforço podem provocar cansaço, tontura, suor e mal-estar. Confusão, desmaio ou convulsão são sinais preocupantes de doença grave pelo calor.'],
 ['Leve a pessoa à sombra ou local fresco, interrompa o esforço e retire excesso de roupa. Refresque com água sobre a pele, ventilação e compressas frias.','Se plenamente alerta e capaz de engolir, pode beber água fresca. Se confusa, priorize 192 e resfriamento seguro.'],
 ['Não mande voltar ao trabalho, não deixe sozinha e não ofereça líquidos se a consciência estiver alterada.'],
 ['Confusão, colapso, convulsão, sintomas intensos ou ausência de melhora: 192 imediatamente.']],['aha','samu']],
 ['olho','Riscos ocupacionais','Lesão ocular e corpo estranho','◉','Evite pressão sobre o olho ferido.',[
 ['Dor, lacrimejamento, vermelhidão, perda visual, impacto ou partícula no olho. Uma perfuração pode não ser evidente.'],
 ['Para poeira superficial, evite esfregar e irrigue suavemente com água limpa. Se houver produto químico, use lava-olhos conforme a orientação do módulo químico.','Se houver objeto cravado ou impacto grave, proteja sem fazer pressão e procure atendimento.'],
 ['Não retire objetos presos, não use pinça, não pressione o globo ocular nem instile medicações por conta própria.'],
 ['Alteração visual, dor intensa, lesão penetrante ou contato químico exigem urgência. Em quadro grave acione 192.']],['manual','aha','samu']],
 ['animais','Riscos ocupacionais','Picada de animal peçonhento','✧','Procure tratamento sem capturar o animal.',[
 ['Picadas de serpentes, escorpiões e outros animais podem causar dor, inchaço, fraqueza ou reações gerais.'],
 ['Afaste a pessoa do perigo e mantenha-a em repouso. Se não atrasar atendimento, lave picadas terrestres com água e sabão. Retire anéis ou acessórios apertados.','Informe características do animal sem tentar capturá-lo e procure atendimento imediatamente.'],
 ['Não faça torniquete, cortes, sucção ou aplique substâncias caseiras. Não arrisque outra exposição para fotografar ou pegar o animal.'],
 ['Acidente com animal peçonhento requer avaliação urgente. Ligue 192 se houver sintomas importantes ou dificuldade de acesso a atendimento.']],['animals','samu']],
 ['esmagamento','Traumas e acidentes','Esmagamento e amputação','⚠','Priorize segurança, sangramento e resgate especializado.',[
 ['Prensagem em máquina, queda de carga ou ferimento com perda de parte do membro podem causar lesões graves.'],
 ['Isole a máquina e acione equipe de resgate. Não tente liberar cargas pesadas ou equipamento energizado. Se a vítima estiver acessível com segurança, controle sangramento com pressão direta.','Siga as instruções do 192/193. Se houver segmento amputado acessível com segurança, mantenha-o protegido em embalagem limpa e entregue à equipe, sem contato direto com gelo.'],
 ['Não tente recolocar partes, não retire objetos presos nem libere a vítima de uma prensagem sem equipe treinada.'],
 ['Ligue 192 e 193 imediatamente. A avaliação e o salvamento devem ser feitos por equipes capacitadas.']],['manual','aha','samu']],
 ['afogamento','Traumas e acidentes','Afogamento','≈','Não entre na água sem treinamento de resgate.',[
 ['Submersão, dificuldade de respirar, tosse intensa ou perda de consciência após contato com água.'],
 ['Peça 193 e 192. A partir de local seguro, ofereça material flutuante ou alcance sem se expor. Após a retirada segura, verifique consciência e respiração.','Se não respirar normalmente, siga o atendente: RCP com ventilações é especialmente importante quando feita por alguém capacitado. Use DEA se disponível conforme instruções.'],
 ['Não entre na água sem capacidade e equipamento, não tente expelir água apertando o abdômen e não atrase o atendimento.'],
 ['Acione imediatamente em afogamento com alteração respiratória ou consciência. Mesmo após aparente recuperação, procure avaliação médica.']],['manual','samu','drowning']]
];
let faMounted=false,faId='inicio',faStep=0,faMode='slides',faCategory='Todos',faQuery='';
const faNorm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function faCurrent(){return FA_LESSONS.find(l=>l[0]===faId)||FA_LESSONS[0]}
function faList(){
 const q=faNorm(faQuery.trim());return FA_LESSONS.filter(l=>(faCategory==='Todos'||l[1]===faCategory)&&faNorm([l[2],l[4],l[1],...l[5].flat()].join(' ')).includes(q)).map(l=>'<button type="button" class="fa-topic '+(l[0]===faId?'selected':'')+'" data-fa-topic="'+l[0]+'" aria-pressed="'+(l[0]===faId)+'"><span class="fa-icon" aria-hidden="true">'+esc(l[3])+'</span><span><strong>'+esc(l[2])+'</strong><small>'+esc(l[4])+'</small></span></button>').join('')||'<p class="muted fa-empty">Nenhum tema encontrado. Experimente outro termo.</p>';
}
function faLesson(){
 const l=faCurrent(),links=[...new Set(l[6])].map(k=>'<a href="'+FA_SOURCES[k][1]+'" target="_blank" rel="noopener noreferrer">'+esc(FA_SOURCES[k][0])+'</a>').join('');
 const slides='<div class="fa-slide"><div class="fa-progress" aria-label="Etapa '+(faStep+1)+' de 4">'+FA_STEPS.map((s,i)=>'<button type="button" data-fa-step="'+i+'" class="'+(i===faStep?'active':i<faStep?'done':'')+'" aria-label="'+esc(s)+'" aria-current="'+(i===faStep?'step':'false')+'"></button>').join('')+'</div><span class="fa-slide-count">Etapa '+(faStep+1)+' de 4</span><h3>'+FA_STEPS[faStep]+'</h3><ul>'+l[5][faStep].map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></div><div class="fa-slide-nav"><button class="secondary" type="button" data-fa-step="'+(faStep-1)+'" '+(faStep===0?'disabled':'')+'>‹ Anterior</button><button class="secondary" type="button" data-fa-read>Ouvir conteúdo</button><button class="primary" type="button" data-fa-step="'+(faStep+1)+'" '+(faStep===3?'disabled':'')+'>Próximo ›</button></div>';
 const reading=l[5].map((list,i)=>'<section class="fa-reading"><h3>'+FA_STEPS[i]+'</h3><ul>'+list.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></section>').join('')+'<button type="button" class="secondary" data-fa-read>Ouvir conteúdo</button><button type="button" class="secondary" data-fa-stop>Parar voz</button>';
 return '<div class="fa-lesson-head"><div><small>'+esc(l[1])+'</small><h2 tabindex="-1" id="fa-title">'+esc(l[2])+'</h2><p>'+esc(l[4])+'</p></div><div class="fa-tabs" aria-label="Formato de estudo"><button type="button" class="'+(faMode==='slides'?'selected':'')+'" data-fa-mode="slides" aria-pressed="'+(faMode==='slides')+'">Slides</button><button type="button" class="'+(faMode==='text'?'selected':'')+'" data-fa-mode="text" aria-pressed="'+(faMode==='text')+'">Leitura</button></div></div>'+ (faMode==='slides'?slides:reading)+'<details class="fa-sources"><summary>Referências e orientações</summary><p>Material introdutório para adultos leigos. Não substitui treinamento prático, avaliação clínica ou orientação da central de emergência. Consultado em 27/12/2026.</p>'+links+'</details>';
}
function firstAidPage(){
 return heading('Primeiros socorros','Aprenda a reconhecer situações e como prestar ajuda inicial com segurança.')+vcEmergency()+
 '<div class="fa-layout"><aside class="panel fa-catalog"><h2>Biblioteca de ocorrências</h2><label>Pesquisar assunto<input id="fa-search" value="'+esc(faQuery)+'" placeholder="Ex.: convulsão, desmaio..." type="search"></label><label>Categoria<select id="fa-category">'+['Todos','Fundamentos','Mal súbito','Traumas e acidentes','Riscos ocupacionais'].map(c=>'<option'+(faCategory===c?' selected':'')+'>'+c+'</option>').join('')+'</select></label><div id="fa-list" class="fa-list">'+faList()+'</div></aside><article class="panel fa-main" id="fa-lesson">'+faLesson()+'</article></div><p class="notice">Material educacional de apoio, não é um protocolo clínico nem substitui treinamento presencial. Em emergência, siga as orientações do SAMU e do serviço de resgate.</p>';
}
function faRefresh(focus=false){if(page!=='firstaid')return;const list=$('#fa-list'),top=list.scrollTop;list.innerHTML=faList();list.scrollTop=top;$('#fa-lesson').innerHTML=faLesson();if(focus){const h=$('#fa-title');h?.focus({preventScroll:true});if(window.matchMedia?.('(max-width:760px)').matches)h?.scrollIntoView({block:'start'})}}
function bindFirstAid(){
 $('#fa-search').oninput=e=>{faQuery=e.target.value;$('#fa-list').innerHTML=faList()};
 $('#fa-category').onchange=e=>{faCategory=e.target.value;$('#fa-list').innerHTML=faList()};
}
function initFirstAid(){
 document.addEventListener('click',e=>{if(page!=='firstaid')return;const b=e.target.closest?.('[data-fa-topic],[data-fa-step],[data-fa-mode],[data-fa-read],[data-fa-stop]');if(!b||b.disabled)return;
 if(b.dataset.faTopic){stopNarration('firstaid');faId=b.dataset.faTopic;faStep=0;faRefresh(true)}
 if(b.dataset.faStep!==undefined){stopNarration('firstaid');faStep=Math.max(0,Math.min(3,Number(b.dataset.faStep)));faRefresh()}
 if(b.dataset.faMode){stopNarration('firstaid');faMode=b.dataset.faMode;faRefresh()}
 if(b.hasAttribute('data-fa-stop'))stopNarration('firstaid');if(b.hasAttribute('data-fa-read')){const l=faCurrent();const t=faMode==='slides'?FA_STEPS[faStep]+'. '+l[5][faStep].join(' '):l[5].map((v,i)=>FA_STEPS[i]+'. '+v.join(' ')).join(' ');if(typeof speakNarrative==='function'){if(!speakNarrative(l[2]+'. '+t,'firstaid'))notify('Ative a narração no cabeçalho para ouvir.');}}
 });
}
